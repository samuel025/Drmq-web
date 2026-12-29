import { Link, useParams } from 'react-router-dom';
import { useState } from 'react';
import { KNOWN_LIMITATIONS, RELEASES, releasePath, sectionKind } from '../data/releases';

const chip = (active: boolean) =>
  `text-xs font-mono rounded px-2.5 py-1 border transition-colors cursor-pointer ${
    active
      ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
      : 'border-slate-700 text-slate-400 hover:text-slate-200 hover:border-slate-500'
  }`;

export function Changelog() {
  const { version } = useParams<{ version?: string }>();
  const [kind, setKind] = useState<string | null>(null);

  const kinds = Array.from(new Set(RELEASES.flatMap((r) => r.sections.map((s) => sectionKind(s.heading)))));
  const selected = version ? RELEASES.filter((r) => r.version === version) : RELEASES;
  const unknownVersion = version !== undefined && selected.length === 0;

  const visible = selected
    .map((release) => ({
      ...release,
      sections: release.sections.filter((s) => kind === null || sectionKind(s.heading) === kind),
    }))
    .filter((release) => kind === null || release.sections.length > 0);

  return (
    <div>
      <div className="inline-block text-xs font-mono tracking-widest text-cyan-500 border border-cyan-500/30 bg-cyan-500/10 rounded px-3 py-1 mb-4">RELEASES</div>
      <h1 className="text-4xl font-bold text-white mb-6">Changelog</h1>
      <p className="text-lg text-slate-300 mb-8 leading-relaxed">
        What changed in each DRMQ release. Releases are tagged on GitHub and published as broker and dashboard container images.
      </p>

      <div className="mb-3 flex flex-wrap items-center gap-2" aria-label="Filter by version">
        <span className="text-xs uppercase tracking-wider text-slate-500 mr-1 w-14">Version</span>
        <Link to="/docs/changelog" className={chip(!version)}>All</Link>
        {RELEASES.map((r) => (
          <Link key={r.version} to={releasePath(r.version)} className={chip(version === r.version)}>
            {r.version}
          </Link>
        ))}
      </div>
      <div className="mb-10 flex flex-wrap items-center gap-2" aria-label="Filter by type of change">
        <span className="text-xs uppercase tracking-wider text-slate-500 mr-1 w-14">Type</span>
        <button type="button" onClick={() => setKind(null)} className={chip(kind === null)}>All</button>
        {kinds.map((k) => (
          <button key={k} type="button" onClick={() => setKind(k)} className={chip(kind === k)}>{k}</button>
        ))}
      </div>

      {unknownVersion && (
        <p className="text-slate-300 mb-8">
          There is no release called <code>{version}</code>. <Link to="/docs/changelog" className="text-cyan-400 hover:underline">Show all releases</Link>.
        </p>
      )}
      {!unknownVersion && visible.length === 0 && (
        <p className="text-slate-400 mb-8">
          No {kind} changes in {version ?? 'any release'}.{' '}
          <button type="button" onClick={() => setKind(null)} className="text-cyan-400 hover:underline cursor-pointer">Clear the type filter</button>.
        </p>
      )}

      {visible.map((release) => (
        <section key={release.version} className="mb-14">
          <div className="flex flex-wrap items-baseline gap-3 mb-2 border-b border-slate-700/50 pb-3">
            <h2 className="text-2xl font-semibold text-slate-100">
              <Link to={releasePath(release.version)} className="hover:text-cyan-300 transition-colors">{release.version}</Link>
            </h2>
            <span className="text-sm text-slate-500">{release.date}</span>
          </div>
          <p className="text-slate-300 mb-4 leading-relaxed">{release.summary}</p>

          {release.upgrade && kind === null && (
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-4 mb-6">
              <p className="text-sm text-amber-200/80 leading-relaxed">
                <strong>Upgrade note:</strong> {release.upgrade}
              </p>
            </div>
          )}

          {release.sections.map((section) => (
            <div key={section.heading} className="mb-6">
              <h3 className={`text-sm font-bold uppercase tracking-wider mb-3 ${section.tone}`}>{section.heading}</h3>
              <ul className="space-y-3">
                {section.entries.map((entry) => (
                  <li key={entry.title} className="bg-slate-800/40 border border-slate-700/50 rounded-lg p-4">
                    <div className="font-semibold text-slate-200 mb-1">{entry.title}</div>
                    <p className="text-sm text-slate-400 leading-relaxed">{entry.body}</p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      ))}

      <h2 className="text-2xl font-semibold text-slate-100 mt-10 mb-4">Known limitations</h2>
      <ul className="list-disc list-inside text-slate-300 space-y-2 mb-8 ml-2">
        {KNOWN_LIMITATIONS.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
