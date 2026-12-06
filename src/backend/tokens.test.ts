import { beforeEach, describe, expect, it, vi } from "vitest";

import { TOKENS_FILE_NAME } from "@/constants";
import type { TokenStore } from "@/types";

const mockExistsSync = vi.fn<(path: string) => boolean>();
const mockReadFile = vi.fn<(path: string, encoding: string) => Promise<string>>();
const mockWriteFile = vi.fn<(path: string, data: string, encoding: string) => Promise<void>>();

vi.mock("node:fs", () => ({
  default: {
    existsSync: (...args: Parameters<typeof mockExistsSync>) => mockExistsSync(...args),
    promises: {
      readFile: (...args: Parameters<typeof mockReadFile>) => mockReadFile(...args),
      writeFile: (...args: Parameters<typeof mockWriteFile>) => mockWriteFile(...args),
    },
  },
}));

const mockApp = {
  getPath: vi.fn<() => string>(() => "/mock/userData"),
  isPackaged: true as boolean,
};

const mockIsAsyncEncryptionAvailable = vi.fn<() => Promise<boolean>>(() => Promise.resolve(true));
const mockEncryptStringAsync = vi.fn<(text: string) => Promise<Buffer>>((text: string) =>
  Promise.resolve(Buffer.from(`encrypted:${text}`)),
);
const mockDecryptStringAsync = vi.fn<
  (buffer: Buffer) => Promise<Electron.DecryptStringAsyncReturnValue>
>((buffer: Buffer) => {
  const str = buffer.toString();

  if (str.startsWith("encrypted:")) {
    return Promise.resolve({ result: str.slice("encrypted:".length), shouldReEncrypt: false });
  }

  return Promise.reject(new Error("Decryption failed"));
});

vi.mock("electron", () => ({
  app: mockApp,
  safeStorage: {
    isAsyncEncryptionAvailable: () => mockIsAsyncEncryptionAvailable(),
    encryptStringAsync: (text: string) => mockEncryptStringAsync(text),
    decryptStringAsync: (buffer: Buffer) => mockDecryptStringAsync(buffer),
  },
}));

const { deleteToken, getToken, isEncryptionAvailable, saveToken } = await import("./tokens");

describe("tokens", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockApp.isPackaged = true;

    mockWriteFile.mockResolvedValue(undefined);
    mockIsAsyncEncryptionAvailable.mockResolvedValue(true);
  });

  describe(isEncryptionAvailable, () => {
    it("returns true when safeStorage encryption is available", async () => {
      mockIsAsyncEncryptionAvailable.mockResolvedValue(true);

      await expect(isEncryptionAvailable()).resolves.toBe(true);
    });

    it("returns false when safeStorage encryption is not available", async () => {
      mockIsAsyncEncryptionAvailable.mockResolvedValue(false);

      await expect(isEncryptionAvailable()).resolves.toBe(false);
    });

    it("returns false in dev mode without accessing safeStorage", async () => {
      mockApp.isPackaged = false;

      await expect(isEncryptionAvailable()).resolves.toBe(false);
      expect(mockIsAsyncEncryptionAvailable).not.toHaveBeenCalled();
    });
  });

  describe(saveToken, () => {
    it("encrypts and stores a token when encryption is available", async () => {
      mockExistsSync.mockReturnValue(false);

      await saveToken("provider-1", "my-secret-token");

      const writtenData = JSON.parse(mockWriteFile.mock.calls[0][1]) as TokenStore;

      expect(writtenData.tokens["provider-1"].encrypted).toBe(true);
      expect(writtenData.tokens["provider-1"].value).toBe(
        Buffer.from("encrypted:my-secret-token").toString("base64"),
      );
    });

    it("rejects without writing the token when encryption fails", async () => {
      mockExistsSync.mockReturnValue(false);
      mockEncryptStringAsync.mockRejectedValueOnce(new Error("Encryption failed"));

      await expect(saveToken("provider-1", "my-secret-token")).rejects.toThrow("Encryption failed");
      expect(mockWriteFile).not.toHaveBeenCalled();
    });

    it("stores a token as plaintext when encryption is not available", async () => {
      mockIsAsyncEncryptionAvailable.mockResolvedValue(false);
      mockExistsSync.mockReturnValue(false);

      await saveToken("provider-1", "my-secret-token");

      const writtenData = JSON.parse(mockWriteFile.mock.calls[0][1]) as TokenStore;

      expect(writtenData.tokens["provider-1"].encrypted).toBe(false);
      expect(writtenData.tokens["provider-1"].value).toBe("my-secret-token");
    });

    it("overwrites an existing token for the same provider ID", async () => {
      const existingStore = {
        tokens: { "provider-1": { value: "old-value", encrypted: false } },
      };
      mockExistsSync.mockReturnValue(true);
      mockReadFile.mockResolvedValue(JSON.stringify(existingStore));

      await saveToken("provider-1", "new-token");

      const writtenData = JSON.parse(mockWriteFile.mock.calls[0][1]) as TokenStore;

      expect(writtenData.tokens["provider-1"].encrypted).toBe(true);
    });

    it("preserves tokens for other providers when saving", async () => {
      const existingStore = {
        tokens: { "provider-1": { value: "existing-value", encrypted: false } },
      };
      mockExistsSync.mockReturnValue(true);
      mockReadFile.mockResolvedValue(JSON.stringify(existingStore));

      await saveToken("provider-2", "another-token");

      const writtenData = JSON.parse(mockWriteFile.mock.calls[0][1]) as TokenStore;

      expect(writtenData.tokens["provider-1"]).toStrictEqual({
        value: "existing-value",
        encrypted: false,
      });
      expect(writtenData.tokens["provider-2"]).toBeDefined();
    });

    it("writes to the userData path", async () => {
      mockExistsSync.mockReturnValue(false);

      await saveToken("provider-1", "token");

      const writtenPath = mockWriteFile.mock.calls[0][0];

      expect(writtenPath).toMatch(/^\/mock\/userData/);
      expect(writtenPath).toContain(TOKENS_FILE_NAME);
    });
  });

  describe(getToken, () => {
    it("decrypts and returns an encrypted token", async () => {
      const encryptedValue = Buffer.from("encrypted:my-secret-token").toString("base64");
      const store = {
        tokens: { "provider-1": { value: encryptedValue, encrypted: true } },
      };
      mockExistsSync.mockReturnValue(true);
      mockReadFile.mockResolvedValue(JSON.stringify(store));

      const result = await getToken("provider-1");

      expect(result).toBe("my-secret-token");
      expect(mockWriteFile).not.toHaveBeenCalled();
    });

    it("re-encrypts and saves the token when safeStorage asks for it", async () => {
      const encryptedValue = Buffer.from("encrypted:my-secret-token").toString("base64");
      const store = {
        tokens: { "provider-1": { value: encryptedValue, encrypted: true } },
      };
      mockExistsSync.mockReturnValue(true);
      mockReadFile.mockResolvedValue(JSON.stringify(store));
      mockDecryptStringAsync.mockResolvedValueOnce({
        result: "my-secret-token",
        shouldReEncrypt: true,
      });
      mockEncryptStringAsync.mockResolvedValueOnce(Buffer.from("rotated:my-secret-token"));

      const result = await getToken("provider-1");

      const writtenData = JSON.parse(mockWriteFile.mock.calls[0][1]) as TokenStore;

      expect(result).toBe("my-secret-token");
      expect(writtenData.tokens["provider-1"]).toStrictEqual({
        value: Buffer.from("rotated:my-secret-token").toString("base64"),
        encrypted: true,
      });
    });

    it("still returns the token when re-encrypting fails", async () => {
      const encryptedValue = Buffer.from("encrypted:my-secret-token").toString("base64");
      const store = {
        tokens: { "provider-1": { value: encryptedValue, encrypted: true } },
      };
      mockExistsSync.mockReturnValue(true);
      mockReadFile.mockResolvedValue(JSON.stringify(store));
      mockDecryptStringAsync.mockResolvedValueOnce({
        result: "my-secret-token",
        shouldReEncrypt: true,
      });
      mockEncryptStringAsync.mockRejectedValueOnce(new Error("Encryption failed"));

      await expect(getToken("provider-1")).resolves.toBe("my-secret-token");
      expect(mockWriteFile).not.toHaveBeenCalled();
    });

    it("does not re-save a token that was deleted while it was being re-encrypted", async () => {
      const encryptedValue = Buffer.from("encrypted:my-secret-token").toString("base64");
      const store = {
        tokens: { "provider-1": { value: encryptedValue, encrypted: true } },
      };
      mockExistsSync.mockReturnValue(true);
      mockReadFile
        .mockResolvedValueOnce(JSON.stringify(store))
        .mockResolvedValueOnce(JSON.stringify({ tokens: {} }));
      mockDecryptStringAsync.mockResolvedValueOnce({
        result: "my-secret-token",
        shouldReEncrypt: true,
      });

      await expect(getToken("provider-1")).resolves.toBe("my-secret-token");
      expect(mockWriteFile).not.toHaveBeenCalled();
    });

    it("returns a plaintext token without decryption", async () => {
      const store = {
        tokens: { "provider-1": { value: "plain-token", encrypted: false } },
      };
      mockExistsSync.mockReturnValue(true);
      mockReadFile.mockResolvedValue(JSON.stringify(store));

      const result = await getToken("provider-1");

      expect(result).toBe("plain-token");
      expect(mockDecryptStringAsync).not.toHaveBeenCalled();
    });

    it("returns null for a non-existent provider ID", async () => {
      const store = { tokens: {} };
      mockExistsSync.mockReturnValue(true);
      mockReadFile.mockResolvedValue(JSON.stringify(store));

      const result = await getToken("non-existent");

      expect(result).toBeNull();
    });

    it("returns null when the tokens file does not exist", async () => {
      mockExistsSync.mockReturnValue(false);

      const result = await getToken("provider-1");

      expect(result).toBeNull();
    });

    it("returns null when decryption fails", async () => {
      const store = {
        tokens: { "provider-1": { value: "bad-encrypted-data", encrypted: true } },
      };
      mockExistsSync.mockReturnValue(true);
      mockReadFile.mockResolvedValue(JSON.stringify(store));

      const result = await getToken("provider-1");

      expect(result).toBeNull();
    });
  });

  describe(deleteToken, () => {
    it("removes a token from the store", async () => {
      const store = {
        tokens: {
          "provider-1": { value: "token-1", encrypted: false },
          "provider-2": { value: "token-2", encrypted: false },
        },
      };
      mockExistsSync.mockReturnValue(true);
      mockReadFile.mockResolvedValue(JSON.stringify(store));

      await deleteToken("provider-1");

      const writtenData = JSON.parse(mockWriteFile.mock.calls[0][1]) as TokenStore;

      expect(writtenData.tokens["provider-1"]).toBeUndefined();
      expect(writtenData.tokens["provider-2"]).toStrictEqual({
        value: "token-2",
        encrypted: false,
      });
    });

    it("does not throw when deleting a non-existent provider ID", async () => {
      mockExistsSync.mockReturnValue(false);

      await expect(deleteToken("non-existent")).resolves.not.toThrow();
    });
  });

  describe("readTokenStore", () => {
    it("returns an empty store when the file contains invalid JSON", async () => {
      mockExistsSync.mockReturnValue(true);
      mockReadFile.mockResolvedValue("not valid json {{{");

      const result = await getToken("provider-1");

      expect(result).toBeNull();
    });

    it("returns an empty store when reading the file throws an error", async () => {
      mockExistsSync.mockReturnValue(true);
      mockReadFile.mockRejectedValue(new Error("Permission denied"));

      const result = await getToken("provider-1");

      expect(result).toBeNull();
    });
  });
});
