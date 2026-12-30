"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Ban, RefreshCw, RotateCcw, TimerReset } from "lucide-react";
import Link from "next/link";

import { ButtonLoading, EmptyState, ErrorState, LoadingSkeleton, PageHeader, SearchInput, StatusBadge, TechnicalDetails } from "@/components/ui";
import { api, formatDate, statusLabel } from "@/services/api";
import type { IngestionJob, JobEvent } from "@/types/api";

const activeStatuses = new Set(["queued", "claimed", "running", "cancelling", "retry_scheduled"]);

export default function TasksPage() {
  const [jobs, setJobs] = useState<IngestionJob[]>([]);
  const [page, setPage] = useState(0);
  const pageSize = 50;
  const [events, setEvents] = useState<Record<number, JobEvent[]>>({});
  const [selectedJobId, setSelectedJobId] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [targetType, setTargetType] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pendingJobId, setPendingJobId] = useState<number | null>(null);
  const [pendingAction, setPendingAction] = useState<"retry" | "cancel" | null>(null);

  const load = useCallback(async (showRefresh = false) => {
    setError("");
    if (showRefresh) setRefreshing(true);
    try {
      const data = await api.listIngestionJobs(undefined, undefined, page, pageSize);
      setJobs(data);
      setSelectedJobId((current) => (current && data.some((job) => job.id === current) ? current : data[0]?.id || null));
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "无法加载任务列表。");
    } finally {
      setLoading(false);
      if (showRefresh) setRefreshing(false);
    }
  }, [page]);

  useEffect(() => {
    load();
    const timer = window.setInterval(() => load(), 5000);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (!selectedJobId) return;
    api
      .getIngestionJobEvents(selectedJobId)
      .then((data) => setEvents((old) => ({ ...old, [selectedJobId]: data })))
      .catch(() => undefined);
  }, [selectedJobId, jobs]);

  const filtered = useMemo(
    () =>
      jobs.filter((job) => {
        const haystack = [job.id, job.document_id, job.source_id, operationLabel(job.job_type), job.status, job.current_step, job.message, job.error_message]
          .join(" ")
          .toLowerCase();
        return haystack.includes(query.toLowerCase()) && (status ? job.status === status : true) && (targetType ? job.target_type === targetType : true);
      }),
    [jobs, query, status, targetType]
  );

  const selectedJob = jobs.find((job) => job.id === selectedJobId) || filtered[0] || null;
  const selectedEvents = selectedJob ? events[selectedJob.id] || [] : [];
  const activeCount = jobs.filter((job) => activeStatuses.has(job.status)).length;
  const attentionCount = jobs.filter((job) => ["awaiting_input", "awaiting_approval"].includes(job.status)).length;
  const failedCount = jobs.filter((job) => ["failed", "interrupted"].includes(job.status)).length;
  const completedCount = jobs.filter((job) => job.status === "completed").length;

  async function retry(job: IngestionJob) {
    setMessage("");
    setPendingJobId(job.id);
    setPendingAction("retry");
    try {
      const next = await api.retryIngestionJob(job.id);
      setSelectedJobId(next.id);
      setMessage(`已创建重试任务 #${next.id}。`);
      await load();
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "创建重试任务失败。");
    } finally {
      setPendingJobId(null);
      setPendingAction(null);
    }
  }

  async function cancel(job: IngestionJob) {
    setMessage("");
    setPendingJobId(job.id);
    setPendingAction("cancel");
    try {
      await api.cancelIngestionJob(job.id);
      setMessage(`已请求取消任务 #${job.id}。`);
      await load();
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "取消任务失败。");
    } finally {
      setPendingJobId(null);
      setPendingAction(null);
    }
  }

  return (
    <div className="page">
      <PageHeader
        action={
          <button className="button" disabled={refreshing} onClick={() => load(true)} type="button">
            {refreshing ? <ButtonLoading label="刷新中" /> : <><RefreshCw size={17} />刷新</>}
          </button>
        }
        description="在一个可观测任务中心跟踪文档解析、图片分析、音频转写、视频关键帧和视频转写。失败任务可以重试，进行中的任务可以取消，完成的任务可以回到对应结果。"
        eyebrow="可观测任务引擎"
        title="任务中心"
      />

      {error && <ErrorState message={error} onRetry={load} />}
      {message && <span className="pill">{message}</span>}

      <section className="grid cols-3">
        <article className="card">
          <span className="muted">进行中</span>
          <p className="stat-value">{activeCount}</p>
        </article>
        <article className="card">
          <span className="muted">已完成</span>
          <p className="stat-value">{completedCount}</p>
        </article>
        <article className="card">
          <span className="muted">需要处理</span>
          <p className="stat-value">{failedCount}</p>
        </article>
      </section>

      <section className="panel stack">
        <div className="row between wrap">
          <div>
            <h2>现在该做什么</h2>
            <p className="muted">先处理需要人工介入的任务，再检查失败任务，最后等待进行中的任务完成。</p>
          </div>
          <Link className="button secondary small" href="/system">检查服务状态</Link>
        </div>
        <div className="grid cols-3">
          <div className="card stack"><strong>1. 待处理</strong><span className="muted">{attentionCount} 个任务等待审批或补充信息。</span></div>
          <div className="card stack"><strong>2. 需要修复</strong><span className="muted">{failedCount} 个任务失败或中断，可以查看原因后重试。</span></div>
          <div className="card stack"><strong>3. 处理中</strong><span className="muted">{activeCount} 个任务仍在执行，保持 Worker 和本地服务运行。</span></div>
        </div>
      </section>

      <section className="panel stack">
        <div className="row between wrap">
          <SearchInput onChange={setQuery} placeholder="搜索任务、来源或步骤…" value={query} />
          <div className="row wrap">
            <select className="select" onChange={(event) => setTargetType(event.target.value)} style={{ maxWidth: 170 }} value={targetType}>
              <option value="">全部对象</option>
              <option value="document">文档</option>
              <option value="media">媒体</option>
            </select>
            <select className="select" onChange={(event) => setStatus(event.target.value)} style={{ maxWidth: 190 }} value={status}>
              <option value="">全部状态</option>
              <option value="queued">排队中</option>
              <option value="running">进行中</option>
              <option value="completed">已完成</option>
              <option value="failed">失败</option>
              <option value="interrupted">已中断</option>
              <option value="cancelled">已取消</option>
            </select>
          </div>
        </div>

        {loading ? (
          <LoadingSkeleton lines={6} />
        ) : filtered.length === 0 ? (
          <EmptyState description="上传来源或执行媒体处理操作后，这里会出现可跟踪的任务。" title="没有匹配的任务" />
        ) : (
          <div className="split">
            <div className="list">
              {filtered.map((job) => (
                <button className={`list-item task-row ${selectedJob?.id === job.id ? "active" : ""}`} key={job.id} onClick={() => setSelectedJobId(job.id)} type="button">
                  <div className="row between">
                    <strong>任务 #{job.id}</strong>
                    <StatusBadge status={job.status} />
                  </div>
                  <span className="muted">
                    {targetLabel(job)} / {operationLabel(job.job_type)} / {stepLabel(job.current_step)}
                  </span>
                  <div className="progress" aria-label={`任务进度 ${job.progress}%`}>
                    <span style={{ width: `${Math.max(0, Math.min(job.progress, 100))}%` }} />
                  </div>
                  <span className="muted">{job.message || job.error_message || "等待 Worker 更新。"}</span>
                </button>
              ))}
            </div>

            {selectedJob && (
              <aside className="drawer stack">
                <div className="row between">
                  <div>
                    <h2>任务 #{selectedJob.id}</h2>
                    <p className="muted">
                      队列 {selectedJob.queue_name} / 第 {selectedJob.attempt} 次尝试（上限 {selectedJob.max_attempts}）
                    </p>
                  </div>
                  <StatusBadge status={selectedJob.status} />
                </div>
                <div className="progress" aria-label={`任务进度 ${selectedJob.progress}%`}>
                  <span style={{ width: `${Math.max(0, Math.min(selectedJob.progress, 100))}%` }} />
                </div>
                <div className="row wrap">
                  <button
                    className="button secondary small"
                    disabled={activeStatuses.has(selectedJob.status) || pendingJobId === selectedJob.id}
                    onClick={() => retry(selectedJob)}
                    type="button"
                  >
                    {pendingJobId === selectedJob.id && pendingAction === "retry" ? (
                      <ButtonLoading label="正在调度" />
                    ) : (
                      <>
                        <RotateCcw size={14} />
                        {selectedJob.status === "completed" ? "重新处理" : "重试"}
                      </>
                    )}
                  </button>
                  <button
                    className="button secondary small"
                    disabled={!activeStatuses.has(selectedJob.status) || pendingJobId === selectedJob.id}
                    onClick={() => cancel(selectedJob)}
                    type="button"
                  >
                    {pendingJobId === selectedJob.id && pendingAction === "cancel" ? (
                      <ButtonLoading label="正在取消" />
                    ) : (
                      <>
                        <Ban size={14} />
                        取消任务
                      </>
                    )}
                  </button>
                  {resultUrl(selectedJob) && (
                    <Link className="button small" href={resultUrl(selectedJob) || "/tasks"}>
                      查看结果
                    </Link>
                  )}
                </div>

                <div className="grid cols-2">
                  <Metric label="处理对象" value={targetLabel(selectedJob)} />
                  <Metric label="操作" value={operationLabel(selectedJob.job_type)} />
                  <Metric label="当前步骤" value={stepLabel(selectedJob.current_step)} />
                  <Metric label="步骤进度" value={`${selectedJob.step_index}/${selectedJob.step_total || 5}`} />
                  <Metric label="Worker" value={selectedJob.worker_id || "尚未领取"} />
                  <Metric label="耗时" value={selectedJob.duration_ms ? `${selectedJob.duration_ms} ms` : "尚未完成"} />
                  <Metric label="创建时间" value={formatDate(selectedJob.created_at)} />
                  <Metric label="心跳" value={formatDate(selectedJob.heartbeat_at)} />
                </div>

                {selectedJob.error_message && <p className="quote">{selectedJob.error_message}</p>}
                <RecoveryHint job={selectedJob} />

                <section className="stack">
                  <div className="row">
                    <TimerReset size={18} />
                    <h3>事件时间线</h3>
                  </div>
                  {selectedEvents.length === 0 ? (
                    <EmptyState description="任务进入队列或开始运行后，Worker 事件会出现在这里。" title="暂无事件" />
                  ) : (
                    <div className="timeline">
                      {selectedEvents.map((event) => (
                        <article className="timeline-item" key={event.id}>
                          <div className="row between">
                            <strong>{statusLabel(event.event_type)}</strong>
                            <span className="muted">{formatDate(event.created_at)}</span>
                          </div>
                          <p className="muted">
                            {stepLabel(event.step)} / {event.progress}%
                          </p>
                          {event.message && <p>{event.message}</p>}
                          {event.technical_message && (
                            <TechnicalDetails title="技术信息">
                              <p className="pre-wrap">{event.technical_message}</p>
                            </TechnicalDetails>
                          )}
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              </aside>
            )}
          </div>
        )}
        {!loading && jobs.length > 0 && (
          <div className="row between wrap">
            <span className="muted">第 {page + 1} 页 · 已加载 {jobs.length} 条任务</span>
            <div className="row">
              <button className="button secondary small" disabled={page === 0 || refreshing} onClick={() => setPage((current) => Math.max(0, current - 1))} type="button">
                上一页
              </button>
              <button className="button secondary small" disabled={jobs.length < pageSize || refreshing} onClick={() => setPage((current) => current + 1)} type="button">
                {jobs.length < pageSize ? "已到末页" : "下一页"}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function operationLabel(value: string) {
  const labels: Record<string, string> = {
    reparse: "解析并建立文档索引",
    reindex: "重建文档索引",
    retry: "重试文档处理",
    image_ocr: "图片 OCR",
    image_visual_description: "图片视觉描述",
    image_screenshot_analysis: "截图报错分析",
    image_full_analysis: "完整图片分析",
    audio_transcription: "音频转写",
    video_transcription: "视频转写",
    video_keyframes: "视频关键帧",
    video_keyframe_ocr: "关键帧 OCR",
    video_visual_description: "关键帧视觉描述",
    video_full_pipeline: "完整视频流水线"
  };
  return labels[value] || value;
}

function stepLabel(value: string | null) {
  if (!value) return "等待中";
  const labels: Record<string, string> = {
    queued: "等待 Worker",
    preflight: "检查来源",
    parsing: "解析文档",
    chunking: "切分内容",
    embedding: "生成向量",
    indexing: "写入索引",
    ocr: "识别文字",
    screenshot_analysis: "分析报错证据",
    visual_description: "分析视觉内容",
    keyframes: "抽取关键帧",
    keyframe_ocr: "识别关键帧文字",
    transcription: "转写音频",
    completed: "已完成"
  };
  return labels[value] || value;
}

function targetLabel(job: IngestionJob) {
  return job.source_id ? `媒体 #${job.source_id}` : `文档 #${job.document_id || "-"}`;
}

function resultUrl(job: IngestionJob) {
  try {
    const parsed = JSON.parse(job.result_json || "{}") as { detail_url?: string };
    if (parsed.detail_url) return parsed.detail_url;
  } catch {
    return null;
  }
  if (job.source_id) return `/media/sources/${job.source_id}`;
  if (job.document_id) return `/documents/${job.document_id}`;
  return null;
}

function recoveryHint(job: IngestionJob) {
  const haystack = [job.status, job.job_type, job.current_step, job.message, job.error_message].join(" ").toLowerCase();
  if (job.status === "completed") {
    return {
      title: "处理已完成",
      detail: "可以打开结果页检查生成的片段、转写、关键帧或引用来源。",
      action: "查看结果"
    };
  }
  if (activeStatuses.has(job.status)) {
    return {
      title: "任务正在处理中",
      detail: "保持 Worker 和本地服务运行；如果长时间没有心跳，先检查 Redis、Worker 进程和系统状态页。",
      action: "检查系统"
    };
  }
  if (job.status === "cancelled") {
    return {
      title: "任务已取消",
      detail: "源资料仍保留。确认配置或文件无误后，可以重新处理。",
      action: "重新处理"
    };
  }
  if (haystack.includes("transcription_not_configured") || haystack.includes("transcription")) {
    return {
      title: "需要配置转写 Provider",
      detail: "音频/视频转写需要真实 speech-to-text provider。未配置时系统会明确拒绝，不会生成假字幕。",
      action: "配置后重试"
    };
  }
  if (haystack.includes("ocr_not_configured") || haystack.includes("vision") || haystack.includes("ocr")) {
    return {
      title: "需要配置 OCR / Vision Provider",
      detail: "图片 OCR、截图报错识别和关键帧理解需要真实 provider。配置后再重试该任务。",
      action: "配置后重试"
    };
  }
  if (haystack.includes("embedding") || haystack.includes("qdrant") || haystack.includes("index")) {
    return {
      title: "检查检索服务",
      detail: "语义索引依赖 Embedding provider 和 Qdrant。先确认系统状态页，再重试索引任务。",
      action: "检查系统"
    };
  }
  if (job.status === "interrupted") {
    return {
      title: "Worker 中断",
      detail: "任务可能在 Worker 停止或服务断开时中断。恢复 Redis/Worker 后重试即可。",
      action: "恢复后重试"
    };
  }
  return {
    title: "需要人工处理",
    detail: "查看事件时间线里的失败阶段和技术信息，修复配置、服务或文件问题后再重试。",
    action: "查看事件"
  };
}

function RecoveryHint({ job }: { job: IngestionJob }) {
  const hint = recoveryHint(job);
  return (
    <article className="card stack">
      <div className="row between wrap">
        <div>
          <span className="muted">恢复建议</span>
          <h3>{hint.title}</h3>
        </div>
        <span className="pill gray">{hint.action}</span>
      </div>
      <p>{hint.detail}</p>
      {!job.status.includes("completed") && (
        <p className="muted">
          配置类问题先到 <Link href="/system">模型与服务</Link> 页面检查；文件或处理阶段问题可结合事件时间线定位。
        </p>
      )}
    </article>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="list-item">
      <span className="muted">{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
