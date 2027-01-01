import { Suspense } from 'react';
import { MapLink } from '@/components/MapLink';
import { ProfileBanner } from '@/components/ProfileBanner';
import { SavedLists } from '@/components/SavedLists';
import { SearchBox, SearchInput } from '@/components/SearchBox';

export default function Home() {
  return (
    <div className="space-y-6">
      <ProfileBanner />
      <Suspense fallback={<SearchInput value="" />}>
        <SearchBox />
      </Suspense>
      <MapLink />
      <SavedLists />
    </div>
  );
}
