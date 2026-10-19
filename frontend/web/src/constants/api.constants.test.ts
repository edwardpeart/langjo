import { describe, expect, it } from "vitest"

import { API_BASE_URL } from "./api.constants"

describe("API configuration", () => {
  it("falls back to the local backend URL when no env override is provided", () => {
    expect(API_BASE_URL).toBe("http://localhost:8000")
  })
})
