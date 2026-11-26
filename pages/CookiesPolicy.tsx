import React from 'react';
import { PageHeader, Card } from '../components/UI';

// Keep this list in step with the code. Every key below is written with localStorage
// (directly or through usePersistedState in utils.ts); nothing else is stored.
const STORED: { key: string; what: string }[] = [
  { key: 'labsuite_dilution_v2', what: 'Your last inputs in the Dilution calculator.' },
  { key: 'labsuite_molarity_v2', what: 'Your last inputs in the Molarity calculator.' },
  { key: 'labsuite_gemini_key', what: 'Your Google AI Studio API key, if you entered one in the AI Illustrator. It is sent only to Google, with each image request.' },
  { key: 'labsuite_cookie_consent', what: 'That you dismissed the storage notice.' },
];

const CookiesPolicy: React.FC = () => {
  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <PageHeader
        title="Cookies and storage"
        description="What this site stores in your browser, and nothing else."
      />

      <Card>
        <div className="space-y-6 text-slate-700 leading-relaxed">
          <p>
            Sidlab Tools sets no cookies and runs no analytics, tracking or ads. There is no
            server: calculations run in your browser and nothing you enter is uploaded.
          </p>

          <div>
            <h2 className="text-base font-semibold text-slate-900 mb-3">Local storage</h2>
            <p className="mb-3">These entries are kept in your browser's local storage on this device:</p>
            <ul className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
              {STORED.map(s => (
                <li key={s.key} className="p-3 sm:flex sm:gap-4">
                  <code className="text-xs font-mono text-slate-500 sm:w-52 shrink-0">{s.key}</code>
                  <span className="block text-sm mt-1 sm:mt-0">{s.what}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-base font-semibold text-slate-900 mb-2">Offline copy</h2>
            <p>
              The site installs a service worker that caches its own pages and scripts so it
              works offline. That cache holds no data you entered.
            </p>
          </div>

          <div>
            <h2 className="text-base font-semibold text-slate-900 mb-2">Third-party requests</h2>
            <p>
              Fonts are loaded from Google Fonts, so Google receives a request from your browser
              when the page loads. The AI Illustrator sends your prompt and key to Google's
              Gemini API when you click generate.
            </p>
          </div>

          <p className="text-sm text-slate-500">
            To remove everything, clear this site's data in your browser settings. Each tool
            then returns to its defaults.
          </p>
        </div>
      </Card>
    </div>
  );
};

export default CookiesPolicy;
