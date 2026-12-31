"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AudioLines, Image as ImageIcon, Search, UploadCloud, Video } from "lucide-react";

import { EmptyState, ErrorState, PageHeader, SearchInput, StatusBadge } from "@/components/ui";
import { api, formatDate, formatDuration, formatFileSize } from "@/services/api";
import type { KnowledgeSpace, SourceItem } from "@/types/api";
import { sourceTypeLabel } from "@/components/evidence-agent/source-presenter";
import { sourceReadyForResearch } from "./media-readiness";

function readMetadata(source: SourceItem): Record<string, unknown> {
  try {
    const parsed = JSON.parse(source.metadata_json || "{}");
    return typeof parsed === "object" && parsed !== null ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
function metadataText(value: unknown, fallback = "未记录") {
  return typeof value === "string" && value.trim() ? value : fallback;
}

export default function MediaLibraryPage() {
  const [sources, setSources] = useState<SourceItem[]>([]);
  const [spaces, setSpaces] = useState<KnowledgeSpace[]>([]);
  const [query, setQuery] = useState("");
  const [spaceId, setSpaceId] = useState(0);
  const [sourceType, setSourceType] = useState("");
  const [readiness, setReadiness] = useState<"all" | "ready" | "attention">("all");
  const [page, setPage] = useState(0);
  const pageSize = 50;
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const [sourceData, spaceData] = await Promise.all([
        api.listSources(spaceId || undefined, sourceType || undefined, page, pageSize),
        api.listSpaces()
      ]);
      setSources(sourceData);
      setSpaces(spaceData);
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "媒体资料加载失败");
    }
  }, [spaceId, sourceType, page]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return sources.filter((source) => {
      const ready = sourceReadyForResearch(source);
      if (readiness === "ready" && !ready) return false;
      if (readiness === "attention" && ready) return false;
      if (!keyword) return true;
      return [
        source.title,
        source.original_filename,
        source.source_type,
        source.mime_type,
        metadataText(readMetadata(source).capability_note, "")
      ]
        .join(" ")
        .toLowerCase()
        .includes(keyword);
    });
  }, [query, readiness, sources]);

  const imageCount = sources.filter((source) => source.source_type === "image").length;
  const audioCount = sources.filter((source) => source.source_type === "audio").length;
  const videoCount = sources.filter((source) => source.source_type === "video").length;
  const researchReadyCount = sources.filter(sourceReadyForResearch).length;
  const attentionCount = sources.length - researchReadyCount;
  const totalSize = sources.reduce((sum, source) => sum + source.file_size, 0);

  return (
    <div className="page">
      <PageHeader
        action={
          <Link className="button" href="/upload">
            <UploadCloud size={17} />
            上传资料
          </Link>
        }
        description="统一查看图片、音频、视频等多模态资料来源。视频支持真实元数据、关键帧、播放器和配置真实 provider 后的时间戳转写。"
        eyebrow="知识管理"
        title="媒体资料库"
      />
      {error && <ErrorState message={error} onRetry={load} />}
      <section className="panel stack">
        <div className="row between wrap">
          <div><h2>媒体资料怎么流转</h2><p className="muted">媒体先保存来源和元数据，再按任务处理 OCR、转写、关键帧和视觉描述。</p></div>
          <span className="pill gray">{filtered.length} 条当前结果</span>
        </div>
        <div className="grid cols-3">
          <div className="card stack"><strong>查看原始资料</strong><span className="muted">打开单条资料可以查看文件、尺寸、时长和处理状态。</span></div>
          <div className="card stack"><strong>跟踪后台任务</strong><span className="muted">转写和视觉任务不会假装完成，所有状态都能在任务中心查看。</span></div>
          <div className="card stack"><strong>再进入研究</strong><span className="muted">建立有效版本后，媒体内容才能作为可回溯证据使用。</span></div>
        </div>
      </section>
      <section className="grid cols-4">
        <article className="card">
          <span className="muted">资料来源</span>
          <p className="stat-value">{sources.length}</p>
        </article>
        <article className="card">
          <span className="muted">图片资料</span>
          <p className="stat-value">{imageCount}</p>
        </article>
        <article className="card">
          <span className="muted">音频资料</span>
          <p className="stat-value">{audioCount}</p>
        </article>
        <article className="card">
          <span className="muted">视频资料</span>
          <p className="stat-value">{videoCount}</p>
        </article>
        <article className="card">
          <span className="muted">可用于研究</span>
          <p className="stat-value">{researchReadyCount}</p>
          <small className="muted">已完成版本和索引</small>
        </article>
      </section>
      <section className="grid cols-1">
        <article className="card">
          <span className="muted">累计大小</span>
          <p className="stat-value">{formatFileSize(totalSize)}</p>
          <small className="muted">{attentionCount} 条资料需要继续处理</small>
        </article>
      </section>
      <section className="panel stack">
        <div className="row between wrap">
          <SearchInput onChange={setQuery} placeholder="搜索标题、文件名、类型或能力说明" value={query} />
          <div className="row wrap">
            <select className="select" onChange={(event) => setSpaceId(Number(event.target.value))} style={{ maxWidth: 210 }} value={spaceId}>
              <option value={0}>全部知识库</option>
              {spaces.map((space) => (
                <option key={space.id} value={space.id}>
                  {space.name}
                </option>
              ))}
            </select>
            <select className="select" onChange={(event) => setSourceType(event.target.value)} style={{ maxWidth: 160 }} value={sourceType}>
              <option value="">全部类型</option>
              <option value="image">图片</option>
              <option value="audio">音频</option>
              <option value="video">视频</option>
            </select>
            <select aria-label="资料可用状态" className="select" onChange={(event) => setReadiness(event.target.value as typeof readiness)} style={{ maxWidth: 170 }} value={readiness}>
              <option value="all">全部可用状态</option>
              <option value="ready">可直接研究</option>
              <option value="attention">需要继续处理</option>
            </select>
          </div>
        </div>
        <p className="muted">当前筛选：{sourceType ? sourceTypeLabel(sourceType) : "全部媒体类型"} · {spaceId ? "已限定知识库" : "全部知识库"} · {readiness === "ready" ? "只看可直接研究" : readiness === "attention" ? "只看需要继续处理" : "全部可用状态"}</p>
        {filtered.length === 0 ? (
          <EmptyState
            action={
              <Link className="button secondary" href="/upload">
                <Search size={16} />
                去上传资料
              </Link>
            }
            description="上传图片、音频或视频后，这里会展示真实尺寸、时长、文件大小和处理能力边界。"
            title="暂无媒体资料"
          />
        ) : (
          <div className="media-grid">
            {filtered.map((source) => {
              const metadata = readMetadata(source);
              const capability = metadataText(metadata.capability_note, "已保存来源记录。");
              const PreviewIcon = source.source_type === "video" ? Video : source.source_type === "audio" ? AudioLines : ImageIcon;
              const readyForResearch = sourceReadyForResearch(source);
              return (
                <Link className="media-card" href={`/media/sources/${source.id}`} key={source.id}>
                  <div className="media-card-preview">
                    <PreviewIcon size={34} />
                  </div>
                  <div className="stack">
                    <div className="row between">
                      <strong>{source.title || source.original_filename || `资料 #${source.id}`}</strong>
                      <StatusBadge status={source.status} />
                    </div>
                    <span className="muted">{source.original_filename || "未记录文件名"}</span>
                    <div className="status-line">
                      <span className="pill gray">{sourceTypeLabel(source.source_type)}</span>
                      <span className={readyForResearch ? "pill" : "pill gold"}>{readyForResearch ? "可直接研究" : "需要继续处理"}</span>
                      {source.width && source.height ? <span className="pill gray">{source.width} x {source.height}</span> : null}
                      {source.duration_ms ? <span className="pill gray">{formatDuration(source.duration_ms)}</span> : null}
                      <span className="pill gray">{formatFileSize(source.file_size)}</span>
                    </div>
                    <p className="muted">{capability}</p>
                    <span className="muted">{formatDate(source.created_at)}</span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
        {sources.length > 0 && (
          <div className="row between wrap">
            <span className="muted">第 {page + 1} 页 · 当前页 {sources.length} 条媒体资料</span>
            <div className="row">
              <button className="button secondary small" disabled={page === 0} onClick={() => setPage((current) => Math.max(0, current - 1))} type="button">上一页</button>
              <button className="button secondary small" disabled={sources.length < pageSize} onClick={() => setPage((current) => current + 1)} type="button">{sources.length < pageSize ? "已到末页" : "下一页"}</button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
