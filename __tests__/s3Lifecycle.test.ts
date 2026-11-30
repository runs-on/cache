import * as cacheUtils from "@actions/cache/lib/internal/cacheUtils";
import { CompressionMethod } from "@actions/cache/lib/internal/constants";
import * as tar from "@actions/cache/lib/internal/tar";
import * as core from "@actions/core";

import { Inputs } from "../src/constants";
import * as backend from "../src/custom/backend";
import { StateProvider } from "../src/stateProvider";

jest.mock("@actions/core");
jest.mock("../src/custom/backend");

process.env.RUNS_ON_S3_BUCKET_CACHE = "test-bucket";
let restore: typeof import("../src/restoreImpl");
let save: typeof import("../src/saveImpl");
const inputs: Record<string, string> = {};
const state: Record<string, string> = {};

beforeAll(async () => {
    restore = await import("../src/restoreImpl");
    save = await import("../src/saveImpl");
});

beforeEach(() => {
    process.env.GITHUB_REF = "refs/heads/main";
    inputs[Inputs.Key] = "npm-key";
    inputs[Inputs.Path] = "node_modules";
    jest.spyOn(core, "getInput").mockImplementation(name => inputs[name] || "");
    jest.spyOn(core, "saveState").mockImplementation((key, value) => {
        state[key] = value;
    });
    jest.spyOn(core, "getState").mockImplementation(key => state[key] || "");
    jest.spyOn(cacheUtils, "getCompressionMethod").mockResolvedValue(
        CompressionMethod.Gzip
    );
    jest.spyOn(cacheUtils, "resolvePaths").mockResolvedValue(["node_modules"]);
    jest.spyOn(cacheUtils, "createTempDirectory").mockResolvedValue("/tmp");
    jest.spyOn(cacheUtils, "getArchiveFileSizeInBytes").mockReturnValue(1024);
    jest.spyOn(cacheUtils, "unlinkFile").mockResolvedValue(undefined);
    jest.spyOn(tar, "createTar").mockResolvedValue(undefined);
    jest.spyOn(tar, "extractTar").mockResolvedValue(undefined);
});

afterEach(() => {
    for (const key of Object.keys(inputs)) {
        delete inputs[key];
    }
    for (const key of Object.keys(state)) {
        delete state[key];
    }
    delete process.env.GITHUB_REF;
    jest.restoreAllMocks();
});

test.each([undefined, "npm-key", "older-key"])(
    "a producer probes %s without downloading and saves only without an exact hit",
    async matchedKey => {
        inputs[Inputs.LookupOnly] = "true";
        jest.spyOn(backend, "getCacheEntry").mockResolvedValue(
            matchedKey
                ? { cacheKey: matchedKey, archiveLocation: "s3://bucket/key" }
                : {}
        );
        await restore.restoreImpl(new StateProvider());
        expect(backend.downloadCache).not.toHaveBeenCalled();
        expect(tar.extractTar).not.toHaveBeenCalled();

        // The runner invokes the combined action's post step after job success.
        await save.saveImpl(new StateProvider());
        expect(backend.saveCache).toHaveBeenCalledTimes(
            matchedKey === "npm-key" ? 0 : 1
        );
    }
);

test.each([undefined, "npm-key"])(
    "a required restore-only consumer of %s does not register save state",
    async matchedKey => {
        inputs[Inputs.FailOnCacheMiss] = "true";
        jest.spyOn(backend, "getCacheEntry").mockResolvedValue(
            matchedKey
                ? { cacheKey: matchedKey, archiveLocation: "s3://bucket/key" }
                : {}
        );
        await restore.restoreOnlyRun();
        expect(core.saveState).not.toHaveBeenCalled();
        expect(backend.saveCache).not.toHaveBeenCalled();
        expect(backend.downloadCache).toHaveBeenCalledTimes(matchedKey ? 1 : 0);
        expect(core.setFailed).toHaveBeenCalledTimes(matchedKey ? 0 : 1);
    }
);
