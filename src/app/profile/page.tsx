import { BackupSection } from '@/components/BackupSection';
import { DataSources } from '@/components/DataSources';
import { ProfileForm } from '@/components/ProfileForm';

export default function ProfilePage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Your profile</h1>
      <ProfileForm />
      <BackupSection />
      <DataSources />
    </div>
  );
}
