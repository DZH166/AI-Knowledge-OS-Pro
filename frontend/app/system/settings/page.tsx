"use client";

import Link from "next/link";
import { Settings } from "lucide-react";

import { CopyButton, PageHeader } from "@/components/ui";

export default function SettingsPage() {
  return (
    <div className="page">
      <PageHeader
        eyebrow="系统"
        title="设置"
        description="集中说明本地配置、Demo 模式、Provider Key 安全和发布边界。真实密钥只应写入被忽略的环境文件或 secret manager。"
        action={
          <Link className="button" href="/system">
            <Settings size={17} />
            查看服务状态
          </Link>
        }
      />
      <section className="grid cols-2">
        <article className="panel stack">
          <h2>配置入口</h2>
          <p>当前项目通过环境变量配置数据库、Redis、Qdrant 和 Provider。不要在 GitHub、截图或文档里写真实 Key。</p>
          <div className="list">
            <Link className="list-item" href="/system">模型与服务状态</Link>
            <article className="list-item">
              <strong>环境变量文档</strong>
              <span className="muted">docs/environment_variables.md</span>
            </article>
            <article className="list-item">
              <strong>Provider 诊断文档</strong>
              <span className="muted">docs/provider_diagnostics.md</span>
            </article>
          </div>
        </article>
        <article className="panel stack">
          <h2>安全边界</h2>
          <p>Demo 模式使用合成数据展示工作流；真实模式缺少 Provider 时必须明确拒绝，不生成假回答、假 OCR 或假转写。</p>
          <p className="quote">发布包必须排除 `.env`、数据库、uploads、logs、node_modules、.next 和缓存。</p>
        </article>
      </section>
      <section className="panel stack" aria-labelledby="gateway-title">
        <div className="row between wrap">
          <div>
            <h2 id="gateway-title">真实模型网关</h2>
          <p className="muted">网关就是项目访问大模型的统一地址。你只需要提供网关地址，网关如果已经在外部完成认证，应用里的 Key 可以留空。</p>
          </div>
          <span className="pill">本地环境配置</span>
        </div>
        <div className="grid cols-3">
          <article className="card stack">
            <strong>1. 创建本地配置</strong>
            <p className="muted">复制项目里的 <code>.env.example</code>，保存为本机专用的 <code>.env</code> 文件。</p>
          </article>
          <article className="card stack">
            <strong>2. 填写网关地址</strong>
            <p className="muted">填写 <code>AI_GATEWAY_BASE_URL</code>。网关不需要应用级认证时，把 <code>AI_GATEWAY_API_KEY</code> 留空。</p>
          </article>
          <article className="card stack">
            <strong>3. 先做连通性检查</strong>
            <p className="muted">通过“模型与服务”页面检测配置，确认后再进行真实问答、检索和媒体处理。</p>
          </article>
        </div>
        <div className="list">
          <div className="list-item">
            <div className="row between wrap"><strong>现在</strong><span className="pill">已写入本地配置</span></div>
            <span className="muted">当前使用 DeepSeek 模型名作为默认聊天模型，应用不会保存或发送空的 Authorization 头。真实调用仍需点击服务状态页检测。</span>
          </div>
          <div className="list-item">
            <div className="row between wrap"><strong>你提供信息后</strong><span className="pill gray">本地配置</span></div>
            <span className="muted">把网关地址写入被忽略的本地环境文件，我会先做连通性检查，再开启真实问答和检索。</span>
          </div>
          <div className="list-item">
            <div className="row between wrap"><strong>验证通过后</strong><span className="pill">真实研究</span></div>
            <span className="muted">先测试语言模型和向量模型，再验证引用、OCR 与转写能力，最后才进行真实资料处理。</span>
          </div>
        </div>
        <div className="row wrap">
          <CopyButton label="复制变量模板" value="AI_GATEWAY_BASE_URL=http://127.0.0.1:8788/v1\nAI_GATEWAY_API_KEY=\nLLM_MODEL=deepseek-chat" />
          <Link className="button secondary small" href="/system">打开服务状态</Link>
        </div>
        <p className="quote">Key 为空时不会发送 Authorization 请求头。共享网关配置会被各项能力复用，单独的 LLM、Embedding、OCR 和转写配置仍可覆盖它。</p>
      </section>
    </div>
  );
}
