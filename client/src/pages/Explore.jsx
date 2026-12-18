import { lazy, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import BackButton from '../components/BackButton.jsx';
import BrandLogo from '../components/BrandLogo.jsx';
import ProfileMenu from '../components/ProfileMenu.jsx';
import SearchBox from '../components/map/SearchBox.jsx';

const ExploreMap = lazy(() => import('../components/ExploreMap.jsx'));

function SearchStart({ onSearch }) {
  const [draft, setDraft] = useState('');
  return (
    <main className="relative isolate min-h-dvh bg-blue-50 font-body text-navy-800">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-contour [mask-image:linear-gradient(140deg,black,transparent_35%,transparent_65%,black)]" />
      <header className="flex items-center justify-between px-4 py-4 sm:px-8 sm:py-6">
        <BackButton variant="ghost" />
        <ProfileMenu />
      </header>
      <section aria-label="Pencarian usaha" className="mx-auto w-full max-w-2xl px-5 pt-[clamp(3rem,22dvh,16rem)] sm:px-8">
        <h1 className="mb-7 flex justify-center sm:mb-9">
          <BrandLogo className="w-[min(66vw,21rem)]" />
        </h1>
        <SearchBox
          variant="start"
          value={draft}
          onChange={setDraft}
          onSubmit={text => { if (text.trim()) onSearch(text.trim()); }}
          placeholder="Cari usaha…"
        />
      </section>
    </main>
  );
}

export default function Explore() {
  const [params, setParams] = useSearchParams();
  // Shared links are explicit selections. Ordinary visits should not start GPS,
  // fetch the catalog, or load map tiles before the search is submitted.
  if (params.get('q')?.trim() || /^[1-9]\d*$/.test(params.get('usaha') ?? '')) {
    return <ExploreMap />;
  }
  return <SearchStart onSearch={q => setParams({ q })} />;
}
