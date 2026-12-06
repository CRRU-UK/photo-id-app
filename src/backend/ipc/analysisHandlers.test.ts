import type { IpcMainInvokeEvent } from "electron";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_PHOTO_EDITS, DEFAULT_SETTINGS } from "@/constants";
import type { AnalysisMatchResults, AnalysisProviderDraft, PhotoBody, SettingsData } from "@/types";

vi.mock("electron", () => ({}));

const MOCK_UUID = "a0b1c2d3-e4f5-6789-abcd-ef0123456789";

const mockAnalyseMatches =
  vi.fn<
    (options: {
      windowId: number;
      directory: string;
      photos: PhotoBody[];
      providers: { name: string; endpoint: string; token: string }[];
    }) => Promise<AnalysisMatchResults | null>
  >();
const mockCancelAnalyseMatches = vi.fn<(windowId: number) => void>();

vi.mock("@/backend/analysis", () => ({
  analyseMatches: (...args: Parameters<typeof mockAnalyseMatches>) => mockAnalyseMatches(...args),
  cancelAnalyseMatches: (...args: Parameters<typeof mockCancelAnalyseMatches>) =>
    mockCancelAnalyseMatches(...args),
}));

const mockGetDirectoryForSender = vi.fn<(webContents: Electron.WebContents) => string | null>();

vi.mock("@/backend/WindowManager", () => ({
  windowManager: {
    getDirectoryForSender: (...args: Parameters<typeof mockGetDirectoryForSender>) =>
      mockGetDirectoryForSender(...args),
  },
}));

const mockGetSettings = vi.fn<() => Promise<SettingsData>>();
const mockUpdateSettings = vi.fn<(settings: SettingsData) => Promise<void>>();
const mockUpsertAnalysisProvider =
  vi.fn<(settings: SettingsData, providerId: string, provider: unknown) => SettingsData>();
const mockRemoveAnalysisProvider =
  vi.fn<(settings: SettingsData, providerId: string) => SettingsData>();

vi.mock("@/backend/settings", () => ({
  getSettings: () => mockGetSettings(),
  updateSettings: (settings: SettingsData) => mockUpdateSettings(settings),
  upsertAnalysisProvider: (settings: SettingsData, providerId: string, provider: unknown) =>
    mockUpsertAnalysisProvider(settings, providerId, provider),
  removeAnalysisProvider: (settings: SettingsData, providerId: string) =>
    mockRemoveAnalysisProvider(settings, providerId),
}));

const mockSaveToken = vi.fn<(id: string, token: string) => Promise<void>>();
const mockGetToken = vi.fn<(id: string) => Promise<string | null>>();
const mockDeleteToken = vi.fn<(id: string) => Promise<void>>();
const mockIsEncryptionAvailable = vi.fn<() => Promise<boolean>>();

vi.mock("@/backend/tokens", () => ({
  saveToken: (...args: Parameters<typeof mockSaveToken>) => mockSaveToken(...args),
  getToken: (...args: Parameters<typeof mockGetToken>) => mockGetToken(...args),
  deleteToken: (...args: Parameters<typeof mockDeleteToken>) => mockDeleteToken(...args),
  isEncryptionAvailable: () => mockIsEncryptionAvailable(),
}));

const mockBroadcastToAllWindows = vi.fn<(channel: string, data: unknown) => void>();

vi.mock("./shared", () => ({
  broadcastToAllWindows: (...args: Parameters<typeof mockBroadcastToAllWindows>) =>
    mockBroadcastToAllWindows(...args),
}));

const {
  handleSaveAnalysisProvider,
  handleDeleteAnalysisProvider,
  handleAnalyseMatches,
  handleCancelAnalyseMatches,
  handleGetEncryptionAvailability,
} = await import("./analysisHandlers");

const createMockEvent = (senderId = 42): IpcMainInvokeEvent =>
  ({ sender: { id: senderId } }) as unknown as IpcMainInvokeEvent;

const mockEvent = createMockEvent();

const createMockPhotoBody = (overrides: Partial<PhotoBody> = {}): PhotoBody =>
  ({
    directory: "/photos",
    name: "photo.jpg",
    thumbnail: "thumbnail.jpg",
    edits: { ...DEFAULT_PHOTO_EDITS },
    isEdited: false,
    ...overrides,
  }) as PhotoBody;

describe("analysis IPC handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUpdateSettings.mockResolvedValue(undefined);
    mockSaveToken.mockResolvedValue(undefined);
    mockDeleteToken.mockResolvedValue(undefined);
    mockGetDirectoryForSender.mockReturnValue("/project");
  });

  describe(handleSaveAnalysisProvider, () => {
    it("creates a new provider with a generated ID when no ID is provided", async () => {
      const draft: AnalysisProviderDraft = {
        name: "Test Provider",
        endpoint: "https://api.example.com",
        token: "secret-token",
      };
      const settings = { ...DEFAULT_SETTINGS } as SettingsData;
      const updatedSettings = { ...settings } as SettingsData;

      // Initial read returns current settings, the post-update broadcast re-reads the saved state
      mockGetSettings.mockResolvedValueOnce(settings).mockResolvedValue(updatedSettings);
      mockUpsertAnalysisProvider.mockReturnValue(updatedSettings);

      await handleSaveAnalysisProvider(mockEvent, draft);

      expect(mockUpsertAnalysisProvider).toHaveBeenCalledWith(
        settings,
        expect.any(String),
        expect.objectContaining({
          name: "Test Provider",
          endpoint: "https://api.example.com",
        }),
      );
      expect(mockSaveToken).toHaveBeenCalledWith(expect.any(String), "secret-token");
      expect(mockUpdateSettings).toHaveBeenCalledWith(updatedSettings);
      expect(mockBroadcastToAllWindows).toHaveBeenCalledWith("ui:settingsUpdated", updatedSettings);
    });

    it("uses the provided ID when updating an existing provider", async () => {
      const draft: AnalysisProviderDraft = {
        id: MOCK_UUID,
        name: "Updated Provider",
        endpoint: "https://api.example.com",
        token: "new-token",
      };
      const settings = { ...DEFAULT_SETTINGS } as SettingsData;
      mockGetSettings.mockResolvedValue(settings);
      mockUpsertAnalysisProvider.mockReturnValue(settings);

      await handleSaveAnalysisProvider(mockEvent, draft);

      expect(mockUpsertAnalysisProvider).toHaveBeenCalledWith(
        settings,
        MOCK_UUID,
        expect.objectContaining({ id: MOCK_UUID }),
      );
    });

    it("does not save a token when none is provided", async () => {
      const draft: AnalysisProviderDraft = {
        name: "No Token Provider",
        endpoint: "https://api.example.com",
      };
      const settings = { ...DEFAULT_SETTINGS } as SettingsData;
      mockGetSettings.mockResolvedValue(settings);
      mockUpsertAnalysisProvider.mockReturnValue(settings);

      await handleSaveAnalysisProvider(mockEvent, draft);

      expect(mockSaveToken).not.toHaveBeenCalled();
    });
  });

  describe(handleDeleteAnalysisProvider, () => {
    it("deletes the provider token, updates settings, and broadcasts", async () => {
      const settings = {
        ...DEFAULT_SETTINGS,
        analysisProviders: [{ id: MOCK_UUID, name: "Test", endpoint: "https://api.com" }],
      } as SettingsData;
      const updatedSettings = { ...DEFAULT_SETTINGS } as SettingsData;

      // Initial read returns current settings, the post-update broadcast re-reads the saved state
      mockGetSettings.mockResolvedValueOnce(settings).mockResolvedValue(updatedSettings);
      mockRemoveAnalysisProvider.mockReturnValue(updatedSettings);

      await handleDeleteAnalysisProvider(mockEvent, MOCK_UUID);

      expect(mockDeleteToken).toHaveBeenCalledWith(MOCK_UUID);
      expect(mockUpdateSettings).toHaveBeenCalledWith(updatedSettings);
      expect(mockBroadcastToAllWindows).toHaveBeenCalledWith("ui:settingsUpdated", updatedSettings);
    });
  });

  describe(handleAnalyseMatches, () => {
    const SECOND_MOCK_UUID = "b1c2d3e4-f5a6-7890-bcde-f01234567890";

    it("throws when no provider is selected", async () => {
      const settings = {
        ...DEFAULT_SETTINGS,
        selectedAnalysisProviderIds: [],
      } as SettingsData;
      mockGetSettings.mockResolvedValue(settings);

      await expect(handleAnalyseMatches(mockEvent, [createMockPhotoBody()])).rejects.toThrow(
        "Analysis provider is not configured.",
      );
    });

    it("throws when the only selected provider has no endpoint", async () => {
      const settings = {
        ...DEFAULT_SETTINGS,
        selectedAnalysisProviderIds: [MOCK_UUID],
        analysisProviders: [{ id: MOCK_UUID, name: "Test", endpoint: "" }],
      } as SettingsData;
      mockGetSettings.mockResolvedValue(settings);

      await expect(handleAnalyseMatches(mockEvent, [createMockPhotoBody()])).rejects.toThrow(
        "Analysis provider is not configured.",
      );
    });

    it("throws naming the provider whose token is not available", async () => {
      const settings = {
        ...DEFAULT_SETTINGS,
        selectedAnalysisProviderIds: [MOCK_UUID],
        analysisProviders: [{ id: MOCK_UUID, name: "Test", endpoint: "https://api.com" }],
      } as SettingsData;
      mockGetSettings.mockResolvedValue(settings);
      mockGetToken.mockResolvedValue(null);

      await expect(handleAnalyseMatches(mockEvent, [createMockPhotoBody()])).rejects.toThrow(
        'Analysis API token for "Test" is not configured or could not be decrypted.',
      );
    });

    it("calls analyseMatches with validated photos and the selected provider", async () => {
      const settings = {
        ...DEFAULT_SETTINGS,
        selectedAnalysisProviderIds: [MOCK_UUID],
        analysisProviders: [{ id: MOCK_UUID, name: "Test", endpoint: "https://api.com" }],
      } as SettingsData;
      const photo = createMockPhotoBody();
      const mockResponse: AnalysisMatchResults = { matches: [], failures: [], providerCount: 1 };

      mockGetSettings.mockResolvedValue(settings);
      mockGetToken.mockResolvedValue("api-token");
      mockAnalyseMatches.mockResolvedValue(mockResponse);

      const result = await handleAnalyseMatches(createMockEvent(42), [photo]);

      expect(mockAnalyseMatches).toHaveBeenCalledWith({
        windowId: 42,
        directory: "/project",
        photos: [expect.objectContaining({ name: "photo.jpg" })],
        providers: [{ name: "Test", endpoint: "https://api.com", token: "api-token" }],
      });
      expect(result).toBe(mockResponse);
    });

    it("forwards every selected provider with its own token", async () => {
      const settings = {
        ...DEFAULT_SETTINGS,
        selectedAnalysisProviderIds: [MOCK_UUID, SECOND_MOCK_UUID],
        analysisProviders: [
          { id: MOCK_UUID, name: "First", endpoint: "https://first.com" },
          { id: SECOND_MOCK_UUID, name: "Second", endpoint: "https://second.com" },
        ],
      } as SettingsData;

      mockGetSettings.mockResolvedValue(settings);
      mockGetToken.mockImplementation((id) =>
        Promise.resolve(id === MOCK_UUID ? "first-token" : "second-token"),
      );
      mockAnalyseMatches.mockResolvedValue({ matches: [], failures: [], providerCount: 1 });

      await handleAnalyseMatches(mockEvent, [createMockPhotoBody()]);

      expect(mockAnalyseMatches).toHaveBeenCalledWith(
        expect.objectContaining({
          providers: [
            { name: "First", endpoint: "https://first.com", token: "first-token" },
            { name: "Second", endpoint: "https://second.com", token: "second-token" },
          ],
        }),
      );
    });

    it("ignores configured providers that are not selected", async () => {
      const settings = {
        ...DEFAULT_SETTINGS,
        selectedAnalysisProviderIds: [SECOND_MOCK_UUID],
        analysisProviders: [
          { id: MOCK_UUID, name: "First", endpoint: "https://first.com" },
          { id: SECOND_MOCK_UUID, name: "Second", endpoint: "https://second.com" },
        ],
      } as SettingsData;

      mockGetSettings.mockResolvedValue(settings);
      mockGetToken.mockResolvedValue("second-token");
      mockAnalyseMatches.mockResolvedValue({ matches: [], failures: [], providerCount: 1 });

      await handleAnalyseMatches(mockEvent, [createMockPhotoBody()]);

      expect(mockAnalyseMatches).toHaveBeenCalledWith(
        expect.objectContaining({
          providers: [{ name: "Second", endpoint: "https://second.com", token: "second-token" }],
        }),
      );
    });

    it("keys the analysis lifecycle by the renderer webContents id, not the project window", async () => {
      /**
       * Project-window and edit-window senders for the same project must produce different keys
       * so their analyses don't abort each other.
       */
      const settings = {
        ...DEFAULT_SETTINGS,
        selectedAnalysisProviderIds: [MOCK_UUID],
        analysisProviders: [{ id: MOCK_UUID, name: "Test", endpoint: "https://api.com" }],
      } as SettingsData;

      mockGetSettings.mockResolvedValue(settings);
      mockGetToken.mockResolvedValue("api-token");
      mockAnalyseMatches.mockResolvedValue({ matches: [], failures: [], providerCount: 1 });

      await handleAnalyseMatches(createMockEvent(11), [createMockPhotoBody()]);
      await handleAnalyseMatches(createMockEvent(22), [createMockPhotoBody()]);

      expect(mockAnalyseMatches).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({ windowId: 11 }),
      );
      expect(mockAnalyseMatches).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ windowId: 22 }),
      );
    });

    it("throws when no project is open for the sender", async () => {
      mockGetDirectoryForSender.mockReturnValue(null);

      await expect(handleAnalyseMatches(mockEvent, [createMockPhotoBody()])).rejects.toThrow(
        "No project open",
      );
    });
  });

  describe(handleCancelAnalyseMatches, () => {
    it("cancels the analysis keyed to the renderer's webContents id", () => {
      handleCancelAnalyseMatches({ sender: { id: 99 } } as unknown as Electron.IpcMainEvent);

      expect(mockCancelAnalyseMatches).toHaveBeenCalledWith(99);
    });
  });

  describe(handleGetEncryptionAvailability, () => {
    it("returns true when encryption is available", async () => {
      mockIsEncryptionAvailable.mockResolvedValue(true);

      await expect(handleGetEncryptionAvailability()).resolves.toBe(true);
    });

    it("returns false when encryption is not available", async () => {
      mockIsEncryptionAvailable.mockResolvedValue(false);

      await expect(handleGetEncryptionAvailability()).resolves.toBe(false);
    });
  });
});
