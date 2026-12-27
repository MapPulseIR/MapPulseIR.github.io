(function (root) {
  'use strict';

  const MP = (root.MapPulse = root.MapPulse || {});
  const { STORAGE_KEYS, DEFAULT_SETTINGS } = MP.constants;

  function getLocal(key, fallback) {
    return new Promise((resolve) => {
      chrome.storage.local.get([key], (res) => {
        resolve(res && res[key] !== undefined ? res[key] : fallback);
      });
    });
  }

  function setLocal(key, value) {
    return new Promise((resolve) => {
      chrome.storage.local.set({ [key]: value }, () => resolve());
    });
  }

  function createDefaultProjects(existingPlaces = []) {
    return [
      {
        id: 'default',
        name: 'پروژه پیش‌فرض',
        createdAt: new Date().toISOString(),
        places: Array.isArray(existingPlaces) ? existingPlaces : []
      }
    ];
  }

  MP.storage = {
    async getSettings() {
      const saved = await getLocal(STORAGE_KEYS.SETTINGS, {});
      return { ...DEFAULT_SETTINGS, ...(saved || {}) };
    },
    async setSettings(settings) {
      await setLocal(STORAGE_KEYS.SETTINGS, { ...DEFAULT_SETTINGS, ...(settings || {}) });
    },
    async getProjects() {
      let projects = await getLocal(STORAGE_KEYS.PROJECTS, null);
      if (!Array.isArray(projects) || projects.length === 0) {
        const legacyPlaces = await getLocal(STORAGE_KEYS.PLACES, []);
        projects = createDefaultProjects(legacyPlaces);
        await setLocal(STORAGE_KEYS.PROJECTS, projects);
      }
      return projects;
    },
    async setProjects(projects) {
      await setLocal(STORAGE_KEYS.PROJECTS, Array.isArray(projects) ? projects : createDefaultProjects([]));
    },
    async getActiveProjectId() {
      const settings = await this.getSettings();
      const projects = await this.getProjects();
      const exists = projects.some((p) => p.id === settings.activeProjectId);
      return exists ? settings.activeProjectId : projects[0].id;
    },
    async getPlaces(projectId) {
      const projects = await this.getProjects();
      const targetId = projectId || (await this.getActiveProjectId());
      const proj = projects.find((p) => p.id === targetId) || projects[0];
      return proj && Array.isArray(proj.places) ? proj.places : [];
    },
    async setPlaces(places, projectId) {
      const projects = await this.getProjects();
      const targetId = projectId || (await this.getActiveProjectId());
      const list = Array.isArray(places) ? places : [];
      const next = projects.map((p) => (p.id === targetId ? { ...p, places: list } : p));
      await this.setProjects(next);
      // Mirror active project to legacy key for safety
      await setLocal(STORAGE_KEYS.PLACES, list);
    },
    async getPresets() {
      const data = await getLocal(STORAGE_KEYS.PRESETS, []);
      return Array.isArray(data) ? data : [];
    },
    async setPresets(presets) {
      await setLocal(STORAGE_KEYS.PRESETS, Array.isArray(presets) ? presets : []);
    },
    async getJob() {
      return getLocal(STORAGE_KEYS.JOB, null);
    },
    async setJob(job) {
      await setLocal(STORAGE_KEYS.JOB, job || null);
    },
    async getSmsConfig() {
      const cfg = await getLocal(STORAGE_KEYS.SMS_CONFIG, {});
      return { apiKey: '', lineNumber: '', ...(cfg || {}) };
    },
    async setSmsConfig(cfg) {
      await setLocal(STORAGE_KEYS.SMS_CONFIG, {
        apiKey: String((cfg && cfg.apiKey) || '').trim(),
        lineNumber: String((cfg && cfg.lineNumber) || '').trim()
      });
    },
    async getSmsLogs() {
      const logs = await getLocal(STORAGE_KEYS.SMS_LOGS, []);
      return Array.isArray(logs) ? logs : [];
    },
    async addSmsLog(entry) {
      const logs = await this.getSmsLogs();
      logs.unshift({ ...entry, sentAt: new Date().toISOString() });
      await setLocal(STORAGE_KEYS.SMS_LOGS, logs.slice(0, 50));
    },
    async exportBackup() {
      return {
        app: 'MapPulse',
        version: '3.0.0',
        exportedAt: new Date().toISOString(),
        projects: await this.getProjects(),
        presets: await this.getPresets(),
        settings: await this.getSettings()
      };
    },
    async importBackup(data) {
      if (!data || !Array.isArray(data.projects) || data.projects.length === 0) {
        throw new Error('Invalid backup structure');
      }
      await this.setProjects(data.projects);
      if (Array.isArray(data.presets)) await this.setPresets(data.presets);
      if (data.settings && typeof data.settings === 'object') await this.setSettings(data.settings);
      return data.projects.length;
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
