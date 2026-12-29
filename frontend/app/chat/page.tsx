"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

import { KnowledgeChat } from "@/components/KnowledgeChat";
import { EmptyState, ErrorState, LoadingSkeleton, PageHeader } from "@/components/ui";
import Link from "next/link";
import { api, formatDate, statusLabel } from "@/services/api";
import type { KnowledgeSpace, QALog } from "@/types/api";

function ChatContent() {
  const searchParams = useSearchParams();
  const defaultSpaceId = Number(searchParams.get("space_id") || 0);
  const [spaces, setSpaces] = useState<KnowledgeSpace[]>([]);
  const [history, setHistory] = useState<QALog[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const [spaceData, historyData] = await Promise.all([api.listSpaces(), api.history(defaultSpaceId || undefined)]);
      setSpaces(spaceData);
      setHistory(historyData);
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "加载失败");
    }
  }, [defaultSpaceId]);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="page">
      <PageHeader eyebrow="AI 助手" title="知识问答" description="选择知识库后连续提问。回答会显示引用来源、检索状态和相关知识片段。" />
      {error && <ErrorState message={error} onRetry={load} />}
      <section className="panel stack">
        <div className="row between wrap">
          <div><h2>问答前准备</h2><p className="muted">先选择知识库，再提出一个可以被资料支持的问题。没有真实模型时，系统会明确提示，不会编造答案。</p></div>
          <Link className="button secondary small" href="/system">查看模型状态</Link>
        </div>
        <div className="grid cols-3">
          <div className="card stack"><strong>限定范围</strong><span className="muted">按知识库隔离资料，避免不同项目的内容混在一起。</span></div>
          <div className="card stack"><strong>查看引用</strong><span className="muted">回答中的引用可以回到具体来源版本和原文位置。</span></div>
          <div className="card stack"><strong>发现缺口</strong><span className="muted">资料不足时会显示检索状态，帮助你决定下一步上传什么。</span></div>
        </div>
      </section>
      {spaces.length === 0 ? <EmptyState title="还没有知识库" description="先创建知识库并上传资料，再开始问答。" /> : <KnowledgeChat defaultSpaceId={defaultSpaceId || spaces[0]?.id} onAsked={load} spaces={spaces} />}
      <section className="panel">
        <h2>最近问答</h2>
        <div className="list" aria-label="最近问答">
          {history.slice(0, 8).map((qa) => (
            <article className="list-item" key={qa.id}>
              <div className="row between"><strong>{qa.question}</strong><span className="pill gray">{statusLabel(qa.retrieval_status)}</span></div>
              <span className="muted">{formatDate(qa.created_at)}</span>
            </article>
          ))}
          {history.length === 0 && <EmptyState title="还没有问答记录" description="完成一次知识问答后，问题和检索状态会显示在这里。" />}
        </div>
      </section>
    </div>
  );
}

export default function ChatPage() {
  return <Suspense fallback={<div className="page"><LoadingSkeleton lines={5} /></div>}><ChatContent /></Suspense>;
}
