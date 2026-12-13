import * as core from "@actions/core";

import {
    getS3RequestHandlerOptions,
    socketTimeoutEnvVar
} from "../src/custom/requestHandler";

jest.mock("@actions/core");

test("no socket timeout when the variable is not set", () => {
    expect(getS3RequestHandlerOptions({})).toBeUndefined();
    expect(getS3RequestHandlerOptions({ [socketTimeoutEnvVar]: "" })).toBe(
        undefined
    );
    expect(core.warning).not.toHaveBeenCalled();
});

test("socket timeout is read in seconds", () => {
    expect(getS3RequestHandlerOptions({ [socketTimeoutEnvVar]: "60" })).toEqual(
        { socketTimeout: 60000 }
    );
    expect(
        getS3RequestHandlerOptions({ [socketTimeoutEnvVar]: "2.5" })
    ).toEqual({ socketTimeout: 2500 });
});

test.each(["0", "0.0001", "-5", "abc", "Infinity"])(
    "invalid value %s is ignored with a warning",
    value => {
        expect(
            getS3RequestHandlerOptions({ [socketTimeoutEnvVar]: value })
        ).toBeUndefined();
        expect(core.warning).toHaveBeenCalledTimes(1);
    }
);
