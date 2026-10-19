import { act, renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { authService } from "@/features/auth/services/authService"
import { useAuth } from "@/features/auth/hooks/useAuth"

const mockNavigate = vi.fn()
const mockLogin = vi.fn()
const mockLogout = vi.fn()
const mockSetLoading = vi.fn()
const mockSetError = vi.fn()

vi.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
}))

vi.mock("@/features/auth/services/authService", () => ({
  authService: {
    signup: vi.fn(),
    login: vi.fn(),
    getCurrentUser: vi.fn(),
  },
}))

vi.mock("@/store/useAuthStore", () => ({
  useAuthStore: () => ({
    user: null,
    isAuthenticated: false,
    isLoading: false,
    error: null,
    login: mockLogin,
    logout: mockLogout,
    setLoading: mockSetLoading,
    setError: mockSetError,
  }),
}))

describe("useAuth navigation flow", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  it("navigates to the dashboard after a successful signup", async () => {
    const user = {
      id: "1",
      username: "alice",
      email: "alice@example.com",
      createdAt: "2024-01-01T00:00:00Z",
      updatedAt: "2024-01-01T00:00:00Z",
    }

    vi.mocked(authService.signup).mockResolvedValue({
      user,
      accessToken: "access-token",
      tokenType: "bearer",
      refreshToken: "refresh-token",
    })
    vi.mocked(authService.getCurrentUser).mockResolvedValue(user)

    const { result } = renderHook(() => useAuth())

    await act(async () => {
      await result.current.signup({
        username: "alice",
        email: "alice@example.com",
        password: "secret123",
      })
    })

    expect(localStorage.getItem("accessToken")).toBe("access-token")
    expect(localStorage.getItem("refreshToken")).toBe("refresh-token")
    expect(mockLogin).toHaveBeenCalledWith({
      user,
      accessToken: "access-token",
      tokenType: "bearer",
    })
    expect(mockNavigate).toHaveBeenCalledWith("/dashboard")
  })

  it("navigates to the dashboard after a successful login", async () => {
    const user = {
      id: "2",
      username: "bob",
      email: "bob@example.com",
      createdAt: "2024-01-02T00:00:00Z",
      updatedAt: "2024-01-02T00:00:00Z",
    }

    vi.mocked(authService.login).mockResolvedValue({
      user,
      accessToken: "login-token",
      tokenType: "bearer",
      refreshToken: "login-refresh",
    })
    vi.mocked(authService.getCurrentUser).mockResolvedValue(user)

    const { result } = renderHook(() => useAuth())

    await act(async () => {
      await result.current.login({
        email: "bob@example.com",
        password: "secret123",
      })
    })

    expect(localStorage.getItem("accessToken")).toBe("login-token")
    expect(localStorage.getItem("refreshToken")).toBe("login-refresh")
    expect(mockLogin).toHaveBeenCalledWith({
      user,
      accessToken: "login-token",
      tokenType: "bearer",
    })
    expect(mockNavigate).toHaveBeenCalledWith("/dashboard")
  })
})
