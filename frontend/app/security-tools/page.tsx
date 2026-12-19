'use client';

import { useRouter } from 'next/navigation';
import { ArrowRight, ClipboardList, Code2, FileSearch, MailWarning } from 'lucide-react';
import SecurityToolsShell from '@/components/SecurityToolsShell';

const toolCards = [
  {
    title: '钓鱼邮件智能鉴定',
    desc: '输入邮件内容，输出欺诈风险评分、可疑 URL/IP 和处置建议。',
    path: '/security-tools/phishing-analyzer',
    icon: MailWarning,
  },
  {
    title: '源代码漏洞审计',
    desc: '粘贴代码进行安全审计，识别漏洞并给出修复后的安全代码。',
    path: '/security-tools/code-vulnerability-scanner',
    icon: Code2,
  },
  {
    title: '蓝队防御规则生成器',
    desc: '将自然语言需求转换为 YARA/Snort/Regex/WAF 规则。',
    path: '/security-tools/rule-generator',
    icon: ClipboardList,
  },
  {
    title: '扫描报告解析',
    desc: '解析 Nmap/Nessus 报告，输出执行摘要和优先修复建议。',
    path: '/security-tools/report-explainer',
    icon: FileSearch,
  },
];

export default function SecurityToolsHubPage() {
  const router = useRouter();

  return (
    <SecurityToolsShell
      title="安全工具箱"
      subtitle="四个独立小应用：鉴定、审计、规则生成、报告解析"
      activeTool="hub"
    >
      <div className="grid gap-4 md:grid-cols-2">
        {toolCards.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => router.push(item.path)}
              className="group rounded-xl border border-line bg-ink-900 p-5 text-left transition-all hover:border-accent/40 hover:shadow-glow"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                    <Icon className="h-5 w-5 text-accent" />
                    {item.title}
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">{item.desc}</p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-600 transition-transform group-hover:translate-x-1 group-hover:text-accent" />
              </div>
            </button>
          );
        })}
      </div>
    </SecurityToolsShell>
  );
}
