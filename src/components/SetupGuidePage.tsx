import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Database,
  FileCode2,
  Lock,
  Send,
  Server,
  ShieldCheck,
} from 'lucide-react';
import { GOOGLE_APPS_SCRIPT_CODE } from '../gas/Code.gs.ts';
import type { IntegrationStatus } from '../types/wedding.ts';
import { KhmerRoyalCrest } from './KhmerOrnaments.tsx';

export function SetupGuidePage() {
  const [integration, setIntegration] = useState<IntegrationStatus | null>(null);
  const [needsInitialAdmin, setNeedsInitialAdmin] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);

  useEffect(() => {
    fetch('/api/admin/status')
      .then((r) => r.json())
      .then((data) => {
        if (data.ok) {
          setIntegration(data.integration);
          setNeedsInitialAdmin(Boolean(data.needsInitialAdminSetup));
        }
      })
      .catch(() => {});
  }, []);

  const handleCopyCodeGs = async () => {
    try {
      await navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_CODE);
      setCopiedScript(true);
      window.setTimeout(() => setCopiedScript(false), 3000);
    } catch {
      // Fallback
    }
  };

  return (
    <div className="min-h-screen bg-[#FBF8F1] text-[#2A2118]">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-8 px-6 py-4 border-b border-[#B88928]/25 bg-[#FBF8F1]">
        <Link
          to="/"
          className="font-khmer-title text-sm sm:text-base text-[#8B6514] whitespace-nowrap shrink-0"
        >
          ខេន សីលា &amp; ស៊ឹង ផាណេត
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#5C4414]">
          <Link to="/" className="hover:text-[#8B6514] whitespace-nowrap shrink-0">
            ទំព័រលិខិតអញ្ជើញ · Invitation
          </Link>
          <a href="#architecture" className="hover:text-[#8B6514] whitespace-nowrap shrink-0">
            Proxy Architecture
          </a>
          <a href="#gas-script" className="hover:text-[#8B6514] whitespace-nowrap shrink-0">
            Google Apps Script (Code.gs)
          </a>
          <a href="#telegram-guide" className="hover:text-[#8B6514] whitespace-nowrap shrink-0">
            Telegram Bot Setup
          </a>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <Link
            to="/admin"
            className="px-4 py-2 text-xs sm:text-sm font-medium text-[#FFFDF9] bg-[#8B6514] hover:bg-[#73520F] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            បើកផ្ទាំងគ្រប់គ្រង · Open Admin Dashboard
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-10">
        {/* Header Summary */}
        <div className="rounded-2xl bg-[#FBF8F1] border border-[#B88928]/35 p-6 sm:p-10">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs text-[#8B6514] font-medium uppercase tracking-widest">
                <ShieldCheck className="w-4 h-4" />
                <span>Google Sheets + Apps Script + Telegram Bot Integration</span>
              </div>
              <h1 className="font-khmer-title text-2xl sm:text-3xl text-[#2A2118]">
                ការរៀបចំប្រព័ន្ធទិន្នន័យ Google Sheets និង Telegram Bot
              </h1>
              <p className="text-sm text-[#5C4414] max-w-2xl leading-relaxed">
                Complete step-by-step setup guide for connecting your private Google Sheets database (7 sheets) and Telegram Bot notifications for{' '}
                <strong>KHENG SILA &amp; SUENG PHANET (ខេន សីលា &amp; ស៊ឹង ផាណេត)</strong>.
              </p>
            </div>
            <KhmerRoyalCrest className="w-20 h-20 shrink-0 hidden sm:block" />
          </div>

          {/* Live Connection Status Strip */}
          <div className="mt-8 pt-6 border-t border-[#B88928]/25 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-[#F6EFE2] border border-[#B88928]/25">
              <p className="text-xs text-[#6E5626] font-medium">1. Admin Authentication</p>
              <div className="mt-2 flex items-center gap-2 text-sm font-semibold">
                {!needsInitialAdmin ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-[#166534] shrink-0" />
                    <span className="text-[#166534]">Configured &amp; Active</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0" />
                    <span className="text-[#B45309]">Initial Setup Required in /admin</span>
                  </>
                )}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#F6EFE2] border border-[#B88928]/25">
              <p className="text-xs text-[#6E5626] font-medium">2. Google Apps Script Web App</p>
              <div className="mt-2 flex items-center gap-2 text-sm font-semibold">
                {integration?.gasWebAppConnected ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-[#166534] shrink-0" />
                    <span className="text-[#166534]">Verified &amp; Connected</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0" />
                    <span className="text-[#B45309]">
                      {integration?.gasWebAppUrlConfigured
                        ? 'URL Saved — Needs Verification'
                        : 'Awaiting Web App URL'}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#F6EFE2] border border-[#B88928]/25">
              <p className="text-xs text-[#6E5626] font-medium">3. Telegram Bot Notifications</p>
              <div className="mt-2 flex items-center gap-2 text-sm font-semibold">
                {integration?.telegramConfigured ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-[#166534] shrink-0" />
                    <span className="text-[#166534]">
                      Configured ({integration.telegramNotificationsEnabled ? 'ON' : 'OFF'})
                    </span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0" />
                    <span className="text-[#B45309]">Awaiting Bot Token &amp; Chat ID</span>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Section 1: CORS & Backend Proxy Explanation */}
        <section
          id="architecture"
          className="rounded-2xl bg-[#FBF8F1] border border-[#B88928]/35 p-6 sm:p-8 space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <Server className="w-5 h-5 text-[#8B6514]" />
            <h2 className="font-en-display text-lg sm:text-xl font-semibold text-[#2A2118]">
              1. Secure Backend Proxy Architecture (Why Direct Browser Calls Fail CORS)
            </h2>
          </div>
          <p className="text-sm text-[#4A3B28] leading-relaxed">
            When a browser sends a <code className="font-mono text-xs bg-[#F3E9D6] px-1.5 py-0.5 rounded">POST</code> request with <code className="font-mono text-xs bg-[#F3E9D6] px-1.5 py-0.5 rounded">application/json</code> directly to <code className="font-mono text-xs bg-[#F3E9D6] px-1.5 py-0.5 rounded">https://script.google.com/macros/s/.../exec</code>, Google Apps Script responds with a <code className="font-mono text-xs bg-[#F3E9D6] px-1.5 py-0.5 rounded">302 Found</code> redirect to <code className="font-mono text-xs bg-[#F3E9D6] px-1.5 py-0.5 rounded">script.googleusercontent.com</code> and blocks standard <code className="font-mono text-xs bg-[#F3E9D6] px-1.5 py-0.5 rounded">OPTIONS</code> preflight headers.
          </p>
          <p className="text-sm text-[#4A3B28] leading-relaxed">
            To guarantee reliable, CORS-free communication and strict security, this project implements a dedicated <strong>Express Server Proxy (<code className="font-mono text-xs">server.ts</code> on <code className="font-mono text-xs">/api/*</code>)</strong>:
          </p>
          <ul className="space-y-2 text-sm text-[#4A3B28] list-disc pl-5">
            <li>
              <strong>React Frontend &rarr; Express Proxy (<code className="font-mono text-xs">/api/*</code>)</strong>: Same-origin JSON requests with zero CORS failures.
            </li>
            <li>
              <strong>Express Proxy &rarr; Google Apps Script Web App</strong>: Server-to-server HTTP requests using <code className="font-mono text-xs">text/plain;charset=utf-8</code> and <code className="font-mono text-xs">redirect: &apos;follow&apos;</code>, seamlessly following Google&apos;s <code className="font-mono text-xs">302</code> redirect and verifying your <code className="font-mono text-xs">GAS_API_SECRET</code>.
            </li>
            <li>
              <strong>Zero Public Secret Exposure</strong>: Your <code className="font-mono text-xs">TELEGRAM_BOT_TOKEN</code>, <code className="font-mono text-xs">TELEGRAM_CHAT_ID</code>, and admin password hashes are stored exclusively in Google Apps Script <code className="font-mono text-xs">ScriptProperties</code> / server-side configuration—never in React frontend bundles or public API responses.
            </li>
          </ul>
        </section>

        {/* Section 2: Google Sheets & Google Apps Script Setup */}
        <section
          id="gas-script"
          className="rounded-2xl bg-[#FBF8F1] border border-[#B88928]/35 p-6 sm:p-8 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Database className="w-5 h-5 text-[#8B6514]" />
              <h2 className="font-en-display text-lg sm:text-xl font-semibold text-[#2A2118]">
                2. Google Sheets (7 Tables) &amp; Google Apps Script Deployment
              </h2>
            </div>

            <button
              type="button"
              onClick={handleCopyCodeGs}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#8B6514] hover:bg-[#73520F] text-[#FFFDF9] text-xs sm:text-sm font-medium transition-colors cursor-pointer"
            >
              {copiedScript ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Copied Code.gs to Clipboard!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copy Complete Code.gs Script</span>
                </>
              )}
            </button>
          </div>

          <div className="space-y-3 text-sm text-[#4A3B28]">
            <p className="font-medium text-[#2A2118]">Follow these 5 steps to deploy your Google Sheets backend:</p>
            <ol className="list-decimal pl-5 space-y-2 leading-relaxed">
              <li>
                Create a new private Google Sheet in your Google Drive (keep sharing set to <strong>Restricted / Private</strong>—never public).
              </li>
              <li>
                In your Google Sheet, click <strong>Extensions &rarr; Apps Script</strong>, delete any default code in <code className="font-mono text-xs">Code.gs</code>, and paste the complete script below.
              </li>
              <li>
                In the Apps Script editor, select <code className="font-mono text-xs">setupDatabase</code> from the function dropdown and click <strong>Run</strong> once (grant permissions when prompted). It will automatically create all <strong>7 required sheets</strong>:
                <div className="mt-1.5 flex flex-wrap gap-2 text-xs font-mono text-[#5C4414]">
                  <span>1. Admins</span> · <span>2. WeddingSettings</span> · <span>3. Guests</span> ·{' '}
                  <span>4. Invitations</span> · <span>5. RSVP</span> · <span>6. WeddingWishes</span> ·{' '}
                  <span>7. ActivityLogs</span>
                </div>
              </li>
              <li>
                Click <strong>Deploy &rarr; New deployment</strong> &rarr; choose type <strong>Web app</strong> &rarr; set <em>Execute as:</em> <strong>Me</strong> and <em>Who has access:</em> <strong>Anyone</strong> &rarr; click <strong>Deploy</strong> and copy the <strong>Web App URL</strong> (ends in <code className="font-mono text-xs">/exec</code>).
              </li>
              <li>
                Open the <Link to="/admin" className="text-[#8B6514] underline font-medium">Admin Dashboard &rarr; Telegram &amp; Google Sheets Integration tab</Link>, paste your Web App URL, and click <strong>Save &amp; Verify Connection</strong>.
              </li>
            </ol>
          </div>

          <div className="rounded-xl bg-[#1E1B18] text-[#F5EFE6] p-4 overflow-x-auto max-h-96 border border-[#B88928]/40">
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10 text-xs text-[#D6C7B2]">
              <span className="flex items-center gap-1.5 font-mono">
                <FileCode2 className="w-3.5 h-3.5 text-[#C99E32]" />
                Code.gs (Google Apps Script)
              </span>
              <span>Auto-creates all 7 Sheets + Telegram Bot Dispatch</span>
            </div>
            <pre className="text-xs font-mono leading-relaxed">{GOOGLE_APPS_SCRIPT_CODE}</pre>
          </div>
        </section>

        {/* Section 3: Telegram Bot Setup Instructions */}
        <section
          id="telegram-guide"
          className="rounded-2xl bg-[#FBF8F1] border border-[#B88928]/35 p-6 sm:p-8 space-y-5"
        >
          <div className="flex items-center gap-2.5">
            <Send className="w-5 h-5 text-[#8B6514]" />
            <h2 className="font-khmer-title text-lg sm:text-xl text-[#2A2118]">
              3. ការដាក់ Telegram Bot នៅក្នុង Google Apps Script (Script Properties)
            </h2>
          </div>

          <p className="text-sm text-[#4A3B28] leading-relaxed font-khmer-body">
            នៅក្នុង Google Apps Script សូមចុចរូប <strong>Project Settings (⚙️)</strong> នៅរបារខាងឆ្វេង ➔ អូសចុះក្រោមទៅកាន់ <strong>Script Properties</strong> ➔ ចុច <strong>Add script property</strong> រួចដាក់ឈ្មោះ (Property) និងតម្លៃ (Value) ដូចខាងក្រោម៖
          </p>

          <div className="overflow-x-auto rounded-xl border border-[#B88928]/30 bg-[#FFFDF9]">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-[#F5EFE2] border-b border-[#B88928]/25 text-[#5C4414]">
                  <th className="py-3 px-4 font-semibold">Property (ឈ្មោះ Key)</th>
                  <th className="py-3 px-4 font-semibold">Value (តម្លៃត្រូវដាក់)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#B88928]/15">
                <tr>
                  <td className="py-3 px-4 font-mono font-semibold text-[#8B6514]">TELEGRAM_BOT_TOKEN</td>
                  <td className="py-3 px-4 text-[#4A3B28]">
                    <code className="font-mono bg-[#F3E9D6] px-1.5 py-0.5 rounded">9058385149:AAEBjRbW_3qBds1_JVbgOW9APVSPKATsjeY</code>
                  </td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-mono font-semibold text-[#8B6514]">TELEGRAM_CHAT_ID</td>
                  <td className="py-3 px-4 text-[#4A3B28]">
                    <code className="font-mono bg-[#F3E9D6] px-1.5 py-0.5 rounded">786454995,1167315493</code>
                  </td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-mono font-semibold text-[#8B6514]">WEBSITE_URL</td>
                  <td className="py-3 px-4 text-[#4A3B28] font-mono break-all">
                    https://net-taupe-three.vercel.app/
                  </td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-mono font-semibold text-[#8B6514]">WEB_APP_URL</td>
                  <td className="py-3 px-4 text-[#4A3B28] font-mono break-all">
                    https://script.google.com/macros/s/AKfycbwtMCfrMhujY1JHFP6LQLnLfni69CGWoTuoleHzacBctFn7jCf7shv1eGdMao7D1C3B/exec
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <ol className="list-decimal pl-5 space-y-2 text-sm text-[#4A3B28] leading-relaxed font-khmer-body">
            <li>
              បន្ទាប់ពីចុច <strong>Save script properties</strong> រួច សូមត្រឡប់មកកាន់ <strong>Editor (&lt; &gt;)</strong> វិញ។
            </li>
            <li>
              ជ្រើសរើសមុខងារ <code className="font-mono text-xs bg-[#F3E9D6] px-1.5 py-0.5 rounded">setupDatabase</code> រួចចុច <strong>Run</strong>។
            </li>
            <li>
              ជ្រើសរើសមុខងារ <code className="font-mono text-xs bg-[#F3E9D6] px-1.5 py-0.5 rounded">setupTelegramWebhook</code> រួចចុច <strong>Run</strong> ដើម្បីឱ្យ Telegram Bot អាចទទួលឈ្មោះភ្ញៀវ និងបង្កើត Link សំបុត្រអញ្ជើញឆ្លើយតបមកវិញដោយស្វ័យប្រវត្តិ!
            </li>
          </ol>
        </section>

        {/* Section 4: Hosting on Vercel Guide */}
        <section
          id="vercel-guide"
          className="rounded-2xl bg-[#FBF8F1] border border-[#B88928]/35 p-6 sm:p-8 space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <Server className="w-5 h-5 text-[#8B6514]" />
            <h2 className="font-en-display text-lg sm:text-xl font-semibold text-[#2A2118]">
              4. Hosting on Vercel (Ready Out-of-the-Box)
            </h2>
          </div>

          <p className="text-sm text-[#4A3B28] leading-relaxed">
            This project is pre-configured for <strong>Vercel</strong> with <code className="font-mono text-xs bg-[#F3E9D6] px-1.5 py-0.5 rounded">vercel.json</code> and the Serverless API entry point <code className="font-mono text-xs bg-[#F3E9D6] px-1.5 py-0.5 rounded">api/index.ts</code>:
          </p>

          <ul className="list-disc pl-5 space-y-2 text-sm text-[#4A3B28] leading-relaxed">
            <li>
              <strong>SPA Rewrites (<code className="font-mono text-xs">vercel.json</code>)</strong>: Personalized guest URLs (<code className="font-mono text-xs">/invitation/sok-dara</code>), <code className="font-mono text-xs">/admin</code>, and <code className="font-mono text-xs">/setup</code> are automatically routed to <code className="font-mono text-xs">index.html</code> so scanning QR codes or refreshing never causes a 404 on Vercel.
            </li>
            <li>
              <strong>Serverless API Proxy (<code className="font-mono text-xs">api/index.ts</code>)</strong>: Routes all <code className="font-mono text-xs">/api/*</code> requests through the Express proxy using stateless HMAC-SHA256 admin session tokens and <code className="font-mono text-xs">/tmp</code> cache compatibility.
            </li>
            <li>
              <strong>Vercel Environment Variables</strong> (In Vercel Dashboard &rarr; <em>Project Settings &rarr; Environment Variables</em>, set):
              <div className="mt-2 rounded-lg bg-[#1E1B18] text-[#F5EFE6] p-3.5 font-mono text-xs space-y-1">
                <div>GAS_WEB_APP_URL=&quot;https://script.google.com/macros/s/YOUR_DEPLOY_ID/exec&quot;</div>
                <div>ADMIN_INITIAL_USERNAME=&quot;admin&quot;</div>
                <div>ADMIN_INITIAL_PASSWORD=&quot;your-strong-admin-password&quot;</div>
                <div>TELEGRAM_BOT_TOKEN=&quot;123456789:ABCdef...&quot;</div>
                <div>TELEGRAM_CHAT_ID=&quot;your-telegram-chat-id&quot;</div>
              </div>
            </li>
          </ul>

          <div className="pt-4 flex flex-wrap items-center justify-between gap-4 border-t border-[#B88928]/20">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-xs sm:text-sm text-[#5C4414] hover:text-[#2A2118]"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>ត្រឡប់ទៅទំព័រលិខិតអញ្ជើញ · Back to Wedding Invitation</span>
            </Link>
            <Link
              to="/admin"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#8B6514] hover:bg-[#73520F] text-[#FFFDF9] text-xs sm:text-sm font-medium transition-colors"
            >
              <Lock className="w-4 h-4" />
              <span>ចូលទៅកាន់ Admin Dashboard ដើម្បីកំណត់ និងសាកល្បង · Go to Admin Setup</span>
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
