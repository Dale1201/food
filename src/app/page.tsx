import { ProfileBanner } from '@/components/ProfileBanner';
import { SavedLists } from '@/components/SavedLists';
import { SearchBox } from '@/components/SearchBox';

export default function Home() {
  return (
    <div className="space-y-6">
      <ProfileBanner />
      <SearchBox />
      <SavedLists />
    </div>
  );
}
