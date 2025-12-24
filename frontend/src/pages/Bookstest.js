import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import Books from "./Books";
import api from "../services/api";

jest.mock("../services/api");

describe("Books page", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders without crashing and shows tabs", async () => {
    api.get.mockResolvedValueOnce({ data: [] }).mockResolvedValueOnce({ data: [] });
    render(<Books />);
    expect(screen.getByText(/My Books/i)).toBeInTheDocument();
    expect(screen.getByText(/Currently Reading/i)).toBeInTheDocument();
    expect(screen.getByText(/Read/i)).toBeInTheDocument();
    expect(screen.getByText(/Future Reads/i)).toBeInTheDocument();
    await waitFor(() => expect(api.get).toHaveBeenCalled());
  });

  it("shows book covers and titles", async () => {
    api.get.mockResolvedValueOnce({
      data: [
        { _id: "1", title: "Book 1", status: "reading", thumbnail: "cover1.png", totalPages: 100 },
        { _id: "2", title: "Book 2", status: "planned", thumbnail: "cover2.png", totalPages: 200 }
      ]
    }).mockResolvedValueOnce({ data: [] });
    render(<Books />);
    await waitFor(() => expect(screen.getByAltText("Book 1")).toBeInTheDocument());
    expect(screen.getByAltText("Book 2")).toBeInTheDocument();
    expect(screen.getByText("Book 1")).toBeInTheDocument();
    expect(screen.getByText("Book 2")).toBeInTheDocument();
  });

  it("allows moving a book from Future Reads to Currently Reading", async () => {
    api.get.mockResolvedValueOnce({
      data: [
        { _id: "2", title: "Book 2", status: "planned", thumbnail: "cover2.png", totalPages: 200 }
      ]
    }).mockResolvedValueOnce({ data: [] });
    api.put.mockResolvedValueOnce({});
    render(<Books />);
    await waitFor(() => expect(screen.getByText("Book 2")).toBeInTheDocument());
    fireEvent.click(screen.getByText(/Start Reading/i));
    await waitFor(() => expect(api.put).toHaveBeenCalled());
  });

  it("shows rating only in Read tab", async () => {
    api.get.mockResolvedValueOnce({
      data: [
        { _id: "3", title: "Book 3", status: "completed", rating: 4, thumbnail: "cover3.png", totalPages: 150 }
      ]
    }).mockResolvedValueOnce({ data: [] });
    render(<Books />);
    fireEvent.click(screen.getByText(/Read/i));
    await waitFor(() => expect(screen.getByText(/Rating:/i)).toBeInTheDocument());
    expect(screen.queryByText(/Rating:/i)).toBeInTheDocument();
  });

  it("progress is only editable in Progress tab", async () => {
    api.get.mockResolvedValue({ data: [
      { _id: "1", title: "Book 1", status: "reading", readingProgress: 20, totalPages: 100 }
    ]});
    render(<Books />);
    expect(screen.queryByPlaceholderText(/Pages read/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByText(/Progress/i));
    expect(screen.getByPlaceholderText(/Pages read/i)).toBeInTheDocument();
  });
});
