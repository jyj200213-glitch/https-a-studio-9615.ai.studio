/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Calculator,
  CheckCircle2,
  RotateCcw,
  XCircle,
} from 'lucide-react';

type JudgmentStatus = '합격' | '보충시험' | '불합격';

interface CalculationResult {
  baseScore: number;
  bonusScore: number;
  passScore: number;
  totalScore: number;
  status: JudgmentStatus;
  shortfall: number | null;
}

const CREATOR_STORAGE_KEY = 'pass_score_calculator_creator_name';
const DEFAULT_CREATOR_NAME = '홍길동';

function roundScore(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function formatScore(value: number): string {
  return Number.isInteger(value) ? String(value) : String(roundScore(value));
}

export default function App() {
  const [baseInput, setBaseInput] = useState<string>('');
  const [bonusInput, setBonusInput] = useState<string>('');
  const [passInput, setPassInput] = useState<string>('');

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<CalculationResult | null>(null);

  const [creatorName, setCreatorName] = useState<string>(() => {
    try {
      const saved = window.localStorage.getItem(CREATOR_STORAGE_KEY);
      return saved && saved.trim() ? saved.trim() : DEFAULT_CREATOR_NAME;
    } catch {
      return DEFAULT_CREATOR_NAME;
    }
  });
  const [isEditingCreator, setIsEditingCreator] = useState<boolean>(false);
  const [creatorDraft, setCreatorDraft] = useState<string>(creatorName);
  const creatorInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditingCreator && creatorInputRef.current) {
      creatorInputRef.current.focus();
      creatorInputRef.current.select();
    }
  }, [isEditingCreator]);

  const handleSaveCreator = () => {
    const trimmed = creatorDraft.trim();
    const nextName = trimmed.length > 0 ? trimmed : DEFAULT_CREATOR_NAME;
    setCreatorName(nextName);
    setCreatorDraft(nextName);
    setIsEditingCreator(false);
    try {
      window.localStorage.setItem(CREATOR_STORAGE_KEY, nextName);
    } catch {
      // Ignore storage failures in restricted environments
    }
  };

  const handleCreatorKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSaveCreator();
    } else if (e.key === 'Escape') {
      setCreatorDraft(creatorName);
      setIsEditingCreator(false);
    }
  };

  const parseValidScore = (raw: string): number | null => {
    const trimmed = raw.trim();
    if (trimmed === '') return null;
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed < 0) return null;
    return parsed;
  };

  const handleCalculate = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const baseScore = parseValidScore(baseInput);
    const bonusScore = parseValidScore(bonusInput);
    const passScore = parseValidScore(passInput);

    if (baseScore === null || bonusScore === null || passScore === null) {
      setResult(null);
      setErrorMessage('값을 확인해 주세요');
      return;
    }

    const totalScore = roundScore(baseScore + bonusScore);
    const supplementThreshold = roundScore(passScore - 10);

    let status: JudgmentStatus;
    let shortfall: number | null = null;

    if (totalScore >= passScore) {
      status = '합격';
      shortfall = null;
    } else if (totalScore >= supplementThreshold) {
      status = '보충시험';
      shortfall = roundScore(passScore - totalScore);
    } else {
      status = '불합격';
      shortfall = roundScore(passScore - totalScore);
    }

    setErrorMessage(null);
    setResult({
      baseScore,
      bonusScore,
      passScore,
      totalScore,
      status,
      shortfall,
    });
  };

  const handleReset = () => {
    setBaseInput('');
    setBonusInput('');
    setPassInput('');
    setErrorMessage(null);
    setResult(null);
  };

  // Compute scale geometry for visual score bar when result is available
  const getScaleMetrics = (res: CalculationResult) => {
    const scaleMax = Math.max(100, res.passScore + 20, res.totalScore + 10);
    const lowerBound = Math.max(0, roundScore(res.passScore - 10));
    const failWidthPct = Math.min(100, (lowerBound / scaleMax) * 100);
    const suppEndPct = Math.min(100, (res.passScore / scaleMax) * 100);
    const suppWidthPct = Math.max(0, suppEndPct - failWidthPct);
    const passWidthPct = Math.max(0, 100 - suppEndPct);
    const scorePct = Math.min(100, Math.max(0, (res.totalScore / scaleMax) * 100));

    return {
      scaleMax,
      lowerBound,
      failWidthPct,
      suppWidthPct,
      passWidthPct,
      suppEndPct,
      scorePct,
    };
  };

  const statusMeta = (status: JudgmentStatus) => {
    if (status === '합격') {
      return {
        textClass: 'text-emerald-700',
        surfaceClass: 'bg-emerald-50/80 border-emerald-200',
        icon: <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0" aria-hidden="true" />,
        summary: '총점이 합격기준점수 이상입니다.',
      };
    }
    if (status === '보충시험') {
      return {
        textClass: 'text-amber-700',
        surfaceClass: 'bg-amber-50/80 border-amber-200',
        icon: <AlertTriangle className="h-6 w-6 text-amber-600 shrink-0" aria-hidden="true" />,
        summary: '합격기준점수에서 10점 이내로 보충시험 대상입니다.',
      };
    }
    return {
      textClass: 'text-rose-700',
      surfaceClass: 'bg-rose-50/80 border-rose-200',
      icon: <XCircle className="h-6 w-6 text-rose-600 shrink-0" aria-hidden="true" />,
      summary: '합격기준점수보다 10점 초과로 부족하여 불합격입니다.',
    };
  };

  const scale = result ? getScaleMetrics(result) : null;
  const activeMeta = result ? statusMeta(result.status) : null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Title Bar: Required exact title + type on left, creator on right end of the same row */}
      <header className="w-full bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap truncate">
            합격 점수 계산기 (A형)
          </h1>

          <div className="flex items-center justify-end shrink-0 text-sm sm:text-base font-medium text-slate-700 whitespace-nowrap">
            {isEditingCreator ? (
              <div className="flex items-center gap-1.5">
                <span className="text-slate-600">제작자:</span>
                <input
                  ref={creatorInputRef}
                  type="text"
                  value={creatorDraft}
                  onChange={(e) => setCreatorDraft(e.target.value)}
                  onBlur={handleSaveCreator}
                  onKeyDown={handleCreatorKeyDown}
                  aria-label="제작자 이름 입력"
                  className="w-24 sm:w-28 px-2 py-1 text-sm text-slate-900 bg-white border border-blue-600 rounded focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  placeholder="이름(한글)"
                />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setCreatorDraft(creatorName);
                  setIsEditingCreator(true);
                }}
                title="클릭하여 제작자 이름을 수정할 수 있습니다"
                className="text-slate-700 hover:text-slate-950 hover:underline underline-offset-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded px-1 py-0.5 cursor-pointer"
              >
                제작자: {creatorName}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Left Column: Input Form */}
          <section
            aria-labelledby="input-section-heading"
            className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between"
          >
            <div>
              <div className="mb-6">
                <h2
                  id="input-section-heading"
                  className="text-lg font-semibold text-slate-900 tracking-tight"
                >
                  점수 입력
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  기본점수, 가산점, 합격기준점수를 입력해 주세요.
                </p>
              </div>

              <form onSubmit={handleCalculate} noValidate className="space-y-5">
                <div>
                  <label
                    htmlFor="base-score"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    기본점수
                  </label>
                  <div className="relative">
                    <input
                      id="base-score"
                      name="baseScore"
                      type="number"
                      step="any"
                      inputMode="decimal"
                      value={baseInput}
                      onChange={(e) => setBaseInput(e.target.value)}
                      placeholder="예: 65"
                      className="w-full h-11 pl-3.5 pr-10 bg-white border border-slate-300 rounded-lg text-base font-mono-num text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15 transition-colors"
                    />
                    <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                      점
                    </span>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="bonus-score"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    가산점
                  </label>
                  <div className="relative">
                    <input
                      id="bonus-score"
                      name="bonusScore"
                      type="number"
                      step="any"
                      inputMode="decimal"
                      value={bonusInput}
                      onChange={(e) => setBonusInput(e.target.value)}
                      placeholder="예: 5"
                      className="w-full h-11 pl-3.5 pr-10 bg-white border border-slate-300 rounded-lg text-base font-mono-num text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15 transition-colors"
                    />
                    <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                      점
                    </span>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="pass-score"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    합격기준점수
                  </label>
                  <div className="relative">
                    <input
                      id="pass-score"
                      name="passScore"
                      type="number"
                      step="any"
                      inputMode="decimal"
                      value={passInput}
                      onChange={(e) => setPassInput(e.target.value)}
                      placeholder="예: 75"
                      className="w-full h-11 pl-3.5 pr-10 bg-white border border-slate-300 rounded-lg text-base font-mono-num text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15 transition-colors"
                    />
                    <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                      점
                    </span>
                  </div>
                </div>

                <div className="pt-2 flex items-center gap-3">
                  <button
                    type="submit"
                    className="flex-1 h-11 px-5 inline-flex items-center justify-center gap-2 bg-blue-700 hover:bg-blue-800 active:scale-[0.99] text-white text-sm font-semibold rounded-lg transition-all whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
                  >
                    <Calculator className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>계산하기</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleReset}
                    className="h-11 px-4 inline-flex items-center justify-center gap-1.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-2"
                  >
                    <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>초기화</span>
                  </button>
                </div>
              </form>
            </div>
          </section>

          {/* Right Column: Result Display & Scoring Criteria */}
          <section
            aria-labelledby="result-section-heading"
            aria-live="polite"
            className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between"
          >
            <div>
              <h2
                id="result-section-heading"
                className="text-lg font-semibold text-slate-900 tracking-tight mb-6"
              >
                판정 결과
              </h2>

              {errorMessage ? (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-200 bg-rose-50/80 p-5 flex items-start gap-3"
                >
                  <AlertCircle
                    className="h-5 w-5 text-rose-600 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-base font-semibold text-rose-700">
                      {errorMessage}
                    </p>
                    <p className="mt-1 text-sm text-rose-700/80">
                      기본점수, 가산점, 합격기준점수는 모두 0 이상의 숫자로 입력해야 합니다.
                    </p>
                  </div>
                </div>
              ) : result && activeMeta && scale ? (
                <div className="space-y-6">
                  {/* Primary Total Score & Judgment Card */}
                  <div
                    className={`rounded-lg border p-6 transition-colors ${activeMeta.surfaceClass}`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                      <div>
                        <p className="text-sm font-medium text-slate-600">총점</p>
                        <div className="mt-1 flex items-baseline gap-1.5">
                          <span className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 font-mono-num">
                            {formatScore(result.totalScore)}
                          </span>
                          <span className="text-lg font-medium text-slate-600">점</span>
                        </div>
                        <p className="mt-1.5 text-xs text-slate-500 font-mono-num">
                          기본점수 {formatScore(result.baseScore)} + 가산점{' '}
                          {formatScore(result.bonusScore)}
                        </p>
                      </div>

                      <div className="sm:text-right">
                        <p className="text-sm font-medium text-slate-600">판정</p>
                        <div className="mt-1 inline-flex items-center gap-2">
                          {activeMeta.icon}
                          <span
                            className={`text-3xl sm:text-4xl font-bold tracking-tight ${activeMeta.textClass}`}
                          >
                            {result.status}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Shortfall Notice (Shown ONLY when not 합격) */}
                    {result.status !== '합격' && result.shortfall !== null && (
                      <div className="mt-5 pt-4 border-t border-slate-900/10 flex items-center justify-between gap-3">
                        <span className={`text-base font-semibold ${activeMeta.textClass}`}>
                          합격까지 {formatScore(result.shortfall)}점 부족
                        </span>
                        <span className="text-xs text-slate-500 font-mono-num">
                          기준 {formatScore(result.passScore)}점 − 총점{' '}
                          {formatScore(result.totalScore)}점
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Precision Visual Score Scale */}
                  <div className="pt-2">
                    <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                      <span>점수 구간 위치</span>
                      <span className="font-mono-num">
                        합격기준 {formatScore(result.passScore)}점
                      </span>
                    </div>

                    <div className="relative pt-6 pb-6">
                      {/* Total Score Indicator */}
                      <div
                        className="absolute top-0 -translate-x-1/2 flex flex-col items-center transition-all duration-200"
                        style={{ left: `${scale.scorePct}%` }}
                      >
                        <span className="text-xs font-semibold text-slate-900 font-mono-num whitespace-nowrap">
                          {formatScore(result.totalScore)}점
                        </span>
                        <span className="w-0.5 h-2 bg-slate-900 mt-0.5" />
                      </div>

                      {/* Segmented Bar */}
                      <div className="h-3 w-full rounded-md overflow-hidden flex bg-slate-100 border border-slate-200">
                        <div
                          className="h-full bg-rose-200 transition-all duration-200"
                          style={{ width: `${scale.failWidthPct}%` }}
                          title="불합격 구간"
                        />
                        <div
                          className="h-full bg-amber-200 transition-all duration-200"
                          style={{ width: `${scale.suppWidthPct}%` }}
                          title="보충시험 구간"
                        />
                        <div
                          className="h-full bg-emerald-200 transition-all duration-200"
                          style={{ width: `${scale.passWidthPct}%` }}
                          title="합격 구간"
                        />
                      </div>

                      {/* Pass Threshold Marker */}
                      <div
                        className="absolute top-5 bottom-5 w-0.5 bg-slate-700"
                        style={{ left: `${scale.suppEndPct}%` }}
                        aria-hidden="true"
                      />

                      {/* Axis Labels */}
                      <div className="mt-2 flex items-center justify-between text-xs text-slate-400 font-mono-num">
                        <span>0</span>
                        <span>
                          보충시험 시작 {formatScore(roundScore(result.passScore - 10))}점 · 합격{' '}
                          {formatScore(result.passScore)}점
                        </span>
                        <span>{formatScore(scale.scaleMax)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center">
                  <p className="text-base font-medium text-slate-700">
                    점수를 입력하고 계산하기 버튼을 눌러주세요
                  </p>
                  <p className="mt-1.5 text-sm text-slate-500">
                    총점과 합격 여부, 미달 시 부족 점수가 이곳에 표시됩니다.
                  </p>
                </div>
              )}
            </div>

            {/* Scoring Criteria Reference Table */}
            <div className="mt-8 pt-6 border-t border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">계산 및 판정 기준</h3>
              <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                <div className="space-y-1">
                  <dt className="font-semibold text-emerald-700">합격</dt>
                  <dd className="text-slate-600 text-xs leading-relaxed">
                    {result
                      ? `총점 ${formatScore(result.passScore)}점 이상`
                      : '총점 ≥ 합격기준점수'}
                  </dd>
                </div>
                <div className="space-y-1">
                  <dt className="font-semibold text-amber-700">보충시험</dt>
                  <dd className="text-slate-600 text-xs leading-relaxed">
                    {result
                      ? `${formatScore(roundScore(result.passScore - 10))}점 이상 ~ ${formatScore(result.passScore)}점 미만`
                      : '기준점수−10 ≤ 총점 ＜ 기준점수'}
                  </dd>
                </div>
                <div className="space-y-1">
                  <dt className="font-semibold text-rose-700">불합격</dt>
                  <dd className="text-slate-600 text-xs leading-relaxed">
                    {result
                      ? `${formatScore(roundScore(result.passScore - 10))}점 미만`
                      : '총점 ＜ 기준점수−10'}
                  </dd>
                </div>
              </dl>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
