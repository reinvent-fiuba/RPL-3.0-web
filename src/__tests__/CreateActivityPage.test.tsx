import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CreateActivityPage from "@/app/(private)/courses/[courseId]/activity/create/page";
import * as activitiesService from "@/services/activitiesService";
import type { Category } from "@/types";

vi.mock("next/navigation", () => ({
  useParams: () => ({ courseId: "1" }),
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}));

vi.mock("@/components/MonacoEditor", () => ({
  default: ({ onChange }: { onChange: (v: string) => void }) => (
    <textarea data-testid="monaco-editor" onChange={(e) => onChange(e.target.value)} />
  ),
}));

vi.mock("@/services/activitiesService", () => ({
  getCategories: vi.fn(),
  createCategory: vi.fn(),
  create: vi.fn(),
}));

const mockGetCategories = vi.mocked(activitiesService.getCategories);
const mockCreateCategory = vi.mocked(activitiesService.createCategory);

const existingCategory: Category = { id: 5, name: "Existing Category", description: "desc" };

beforeEach(() => {
  vi.clearAllMocks();
  mockGetCategories.mockResolvedValue([existingCategory]);
});

async function renderPage() {
  const user = userEvent.setup();
  render(<CreateActivityPage />);
  // Wait for categories to load
  await waitFor(() => expect(mockGetCategories).toHaveBeenCalledWith(1));
  return user;
}

// The redesigned editor uses a native <select> labelled "Categoría".
function categorySelect() {
  return screen.getByRole("combobox", { name: /categoría/i });
}

async function clickCreateNew(user: ReturnType<typeof userEvent.setup>) {
  await user.selectOptions(categorySelect(), "__create__");
}

describe("CreateActivityPage — category dropdown", () => {
  it("lists existing categories in the dropdown", async () => {
    await renderPage();
    expect(await within(categorySelect()).findByRole("option", { name: "Existing Category" })).toBeInTheDocument();
  });

  it("always shows the 'Nueva categoría…' option", async () => {
    await renderPage();
    expect(within(categorySelect()).getByRole("option", { name: /nueva categoría/i })).toBeInTheDocument();
  });

  it("opens the New Category dialog when 'Nueva categoría…' is chosen", async () => {
    const user = await renderPage();
    await clickCreateNew(user);
    expect(await screen.findByRole("dialog", { name: /nueva categoría/i })).toBeInTheDocument();
  });
});

describe("CreateActivityPage — new category dialog", () => {
  it("disables the Create button when the name is empty", async () => {
    const user = await renderPage();
    await clickCreateNew(user);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("button", { name: /^crear$/i })).toBeDisabled();
  });

  it("enables the Create button once a name is entered", async () => {
    const user = await renderPage();
    await clickCreateNew(user);
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText(/^nombre/i), "New Cat");
    expect(within(dialog).getByRole("button", { name: /^crear$/i })).toBeEnabled();
  });

  it("closes the dialog on Cancel without creating anything", async () => {
    const user = await renderPage();
    await clickCreateNew(user);
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: /cancelar/i }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(mockCreateCategory).not.toHaveBeenCalled();
  });

  it("calls createCategory with name and description on submit", async () => {
    const newCat: Category = { id: 99, name: "New Cat", description: "Some desc" };
    mockCreateCategory.mockResolvedValue(newCat);

    const user = await renderPage();
    await clickCreateNew(user);
    const dialog = await screen.findByRole("dialog");

    await user.type(within(dialog).getByLabelText(/^nombre/i), "New Cat");
    await user.type(within(dialog).getByLabelText(/descripción/i), "Some desc");
    await user.click(within(dialog).getByRole("button", { name: /^crear$/i }));

    await waitFor(() =>
      expect(mockCreateCategory).toHaveBeenCalledWith(1, { name: "New Cat", description: "Some desc" })
    );
  });

  it("calls createCategory without description when description is blank", async () => {
    const newCat: Category = { id: 99, name: "New Cat" };
    mockCreateCategory.mockResolvedValue(newCat);

    const user = await renderPage();
    await clickCreateNew(user);
    const dialog = await screen.findByRole("dialog");

    await user.type(within(dialog).getByLabelText(/^nombre/i), "New Cat");
    await user.click(within(dialog).getByRole("button", { name: /^crear$/i }));

    await waitFor(() =>
      expect(mockCreateCategory).toHaveBeenCalledWith(1, { name: "New Cat", description: undefined })
    );
  });

  it("closes the dialog and appends the new category after success", async () => {
    const newCat: Category = { id: 99, name: "New Cat" };
    mockCreateCategory.mockResolvedValue(newCat);

    const user = await renderPage();
    await clickCreateNew(user);
    const dialog = await screen.findByRole("dialog");

    await user.type(within(dialog).getByLabelText(/^nombre/i), "New Cat");
    await user.click(within(dialog).getByRole("button", { name: /^crear$/i }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    // New category now appears in the dropdown
    expect(within(categorySelect()).getByRole("option", { name: "New Cat" })).toBeInTheDocument();
  });

  it("auto-selects the newly created category", async () => {
    const newCat: Category = { id: 99, name: "New Cat" };
    mockCreateCategory.mockResolvedValue(newCat);

    const user = await renderPage();
    await clickCreateNew(user);
    const dialog = await screen.findByRole("dialog");

    await user.type(within(dialog).getByLabelText(/^nombre/i), "New Cat");
    await user.click(within(dialog).getByRole("button", { name: /^crear$/i }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(categorySelect()).toHaveValue("99");
  });

  it("shows an error snackbar and keeps the dialog open when createCategory fails", async () => {
    mockCreateCategory.mockRejectedValue({ err: { detail: "Category name already taken" } });

    const user = await renderPage();
    await clickCreateNew(user);
    const dialog = await screen.findByRole("dialog");

    await user.type(within(dialog).getByLabelText(/^nombre/i), "Duplicate");
    await user.click(within(dialog).getByRole("button", { name: /^crear$/i }));

    await waitFor(() => expect(screen.getByText("Category name already taken")).toBeInTheDocument());
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});
