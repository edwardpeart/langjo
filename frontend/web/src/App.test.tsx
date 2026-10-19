import { render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it, vi } from "vitest"

import { RequireAuth } from "@/App"
import { useAuthStore } from "@/store/useAuthStore"

vi.mock("@/store/useAuthStore", () => ({
  useAuthStore: vi.fn(),
}))

describe("RequireAuth", () => {
  it("redirects unauthenticated users to the login page", () => {
    vi.mocked(useAuthStore).mockImplementation((selector: any) =>
      selector({ isAuthenticated: false })
    )

    localStorage.clear()

    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <RequireAuth>
          <div>Protected dashboard</div>
        </RequireAuth>
      </MemoryRouter>
    )

    expect(screen.queryByText("Protected dashboard")).toBeNull()
  })

  it("renders children when the user is authenticated", () => {
    vi.mocked(useAuthStore).mockImplementation((selector: any) =>
      selector({ isAuthenticated: true })
    )

    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <RequireAuth>
          <div>Protected dashboard</div>
        </RequireAuth>
      </MemoryRouter>
    )

    expect(screen.getByText("Protected dashboard")).toBeTruthy()
  })
})
