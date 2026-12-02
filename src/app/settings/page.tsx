import { getDb } from '@/db';
import { getSettings } from '@/db/settings';
import SettingsForm from './SettingsForm';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export default function SettingsPage() {
  const settings = getSettings(getDb());
  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">设置</h1>
      <SettingsForm settings={settings} />
    </div>
  );
}
