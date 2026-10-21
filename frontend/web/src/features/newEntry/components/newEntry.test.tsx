import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import NewEntry from "@/features/newEntry/components/newEntry"

const mockSaveEntry = vi.fn()
const mockOnSaved = vi.fn()

vi.mock("@/features/newEntry/hooks/useEntry", () => ({
  useSaveEntry: () => ({
    saveEntry: mockSaveEntry,
    saving: false,
    error: null,
  }),
}))

describe("NewEntry", () => {
  it("alerts with the numeric newWordsAdded count returned from the API", async () => {
    const alertSpy = vi
      .spyOn(window, "alert")
      .mockImplementation(() => undefined)
    mockSaveEntry.mockResolvedValue({
      entry: {
        id: 1,
        body: "Sample text",
        createdAt: "2024-01-01T00:00:00.000Z",
        updatedAt: "2024-01-01T00:00:00.000Z",
      },
      newWordsAdded: 3,
    })

    render(<NewEntry onSaved={mockOnSaved} />)

    fireEvent.change(screen.getByPlaceholderText("Write today's entry..."), {
      target: { value: "A new journal entry" },
    })
    fireEvent.click(screen.getByRole("button", { name: "Save" }))

    expect(mockSaveEntry).toHaveBeenCalledWith("A new journal entry", undefined)
    expect(alertSpy).toHaveBeenCalledWith("New vocabulary added: 3")
    expect(mockOnSaved).toHaveBeenCalledWith({
      entry: {
        id: 1,
        body: "Sample text",
        createdAt: "2024-01-01T00:00:00.000Z",
        updatedAt: "2024-01-01T00:00:00.000Z",
      },
      newWordsAdded: 3,
    })
  })
})
