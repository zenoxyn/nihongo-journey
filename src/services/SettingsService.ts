import { DEFAULT_USER_SETTINGS, LocalStorageAdapter } from '@/src/persistence';
import { UserSettingsSchema } from '@/src/schemas/user';
import type { UserSettings } from '@/src/types/user';

export class SettingsService {
  constructor(private readonly storage: LocalStorageAdapter) {}

  getSettings(): UserSettings {
    return this.storage.getSettings();
  }

  updateSettings(patch: Partial<UserSettings>): UserSettings {
    const current = this.storage.getSettings();
    const next = UserSettingsSchema.parse({
      ...current,
      ...patch,
    });
    return this.storage.saveSettings(next);
  }

  resetSettings(): UserSettings {
    return this.storage.saveSettings({ ...DEFAULT_USER_SETTINGS });
  }
}
