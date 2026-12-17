import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "@/components/ui/toast";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReviewSectionDto } from "@pms/shared-types";
import { EvaluatorScoringForm, type EvaluatorScoringFormProps } from "@/features/evaluations/components/evaluator-scoring-form";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const guid = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const [RATE, STRICT, NOTE, CHOICE, SHORT] = [guid(131), guid(132), guid(133), guid(134), guid(135)] as const;
const OFTEN = guid(901);
const BACK = "/reviews?state=not_started";

const question = (
  questionId: string,
  prompt: string,
  questionType: ReviewSectionDto["questions"][number]["questionType"],
  isRequired: boolean,
  extra: Partial<ReviewSectionDto["questions"][number]> = {},
) => ({ questionId, prompt, questionType, isRequired, allowNotObserved: false, options: [], ...extra });

const SECTIONS: ReviewSectionDto[] = [
  {
    sectionId: guid(121),
    title: "Collaboration",
    questions: [
      question(RATE, "Shares knowledge", "rating_scale", true, { allowNotObserved: true }),
      question(STRICT, "Meets commitments", "rating_scale", true),
      question(NOTE, "Tell us more", "paragraph", false),
    ],
  },
  {
    sectionId: guid(122),
    title: "Ownership",
    questions: [
      question(CHOICE, "Asks for help", "multiple_choice", true, {
        options: [
          { optionId: OFTEN, label: "Often" },
          { optionId: guid(902), label: "Rarely" },
        ],
      }),
      question(SHORT, "One strength", "short_answer", false),
    ],
  },
];
const COMPLETE = { [RATE]: "4", [STRICT]: "5", [CHOICE]: OFTEN };
const OK = { message: null, fieldErrors: {} };

const onSave = vi.fn();
const onSubmit = vi.fn();

function renderForm(props: Partial<EvaluatorScoringFormProps> = {}) {
  const all: EvaluatorScoringFormProps = {
    sections: SECTIONS,
    initialAnswers: {},
    isEditable: true,
    backHref: BACK,
    onSave,
    onSubmit,
    ...props,
  };
  return { ...render(<EvaluatorScoringForm {...all} />), props: all };
}

const ratings = (name: RegExp) => screen.getByRole("radiogroup", { name });
const rating = (question: RegExp, choice: string) => within(ratings(question)).getByRole("radio", { name: choice });
const rate = (question: RegExp, choice: string) => userEvent.setup().click(rating(question, choice));
const choicesOf = (question: RegExp) => within(ratings(question)).getAllByRole("radio").map((radio) => radio.getAttribute("aria-label"));
const completion = () => within(screen.getByRole("complementary", { name: "Review Progress" }));
/** The big count: two sizes of text in one line. */
const count = (words: string) => completion().getByText((_, element) => element?.tagName === "P" && element.textContent === words);
const tiles = () => completion().getAllByRole("listitem").map((tile) => tile.textContent);
const section = (title: string) => screen.getByRole("button", { name: new RegExp(title) });
const openSection = (title: string) => userEvent.setup().click(section(title));
const NUMBERS = ["1 Never", "2 Rarely", "3 Sometimes", "4 Often", "5 Always"];
const text = (name: RegExp) => screen.getByRole("textbox", { name });
const button = (name: string) => screen.getByRole("button", { name });
const backLink = () => screen.getByRole("link", { name: "Back to Reviews" });

beforeEach(() => {
  push.mockReset();
  onSave.mockReset().mockResolvedValue(OK);
  onSubmit.mockReset().mockResolvedValue(OK);
});

describe("EvaluatorScoringForm questions", () => {
  it("shows each section with its questions, and marks the optional ones", async () => {
    renderForm();

    expect(ratings(/Shares knowledge/)).toHaveAttribute("aria-required", "true");
    expect(text(/Tell us more/)).toHaveAccessibleDescription("Optional");
    await openSection("Ownership");
    expect(text(/One strength/)).toHaveAccessibleDescription("Optional");
    expect(ratings(/Asks for help/)).toHaveAttribute("aria-required", "true");
  });

  it("numbers the sections, counts their questions, and numbers each question", () => {
    renderForm();

    expect(within(section("Collaboration")).getByText("01")).toHaveAttribute("aria-hidden", "true");
    expect(within(section("Collaboration")).getByText("3 questions")).toBeTruthy();
    expect(within(section("Ownership")).getByText("2 questions")).toBeTruthy();
    expect(screen.getAllByText(/^Question \d$/).map((chip) => chip.textContent)).toEqual(["Question 1", "Question 2", "Question 3"]);
  });

  it("opens the first section, keeps one open at a time, and lets that one close", async () => {
    renderForm();
    expect(section("Collaboration")).toHaveAttribute("aria-expanded", "true");
    expect(section("Ownership")).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("combobox")).toBeNull();

    await openSection("Ownership");

    expect(section("Ownership")).toHaveAttribute("aria-expanded", "true");
    expect(section("Collaboration")).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("radiogroup", { name: /Meets commitments/ })).toBeNull();
    await openSection("Ownership");
    expect(section("Ownership")).toHaveAttribute("aria-expanded", "false");
  });

  it("keeps the answers of a closed section, shows them again, and saves them", async () => {
    renderForm();
    await rate(/Meets commitments/, "4 Often");
    await userEvent.setup().type(text(/Tell us more/), "Steady.");

    await openSection("Ownership");
    await userEvent.setup().click(button("Save as Draft"));

    expect(onSave.mock.calls[0]?.[0].answers.map((answer: { questionId: string }) => answer.questionId)).toEqual([STRICT, NOTE]);
    await openSection("Collaboration");
    expect(rating(/Meets commitments/, "4 Often")).toBeChecked();
    expect((text(/Tell us more/) as HTMLTextAreaElement).value).toBe("Steady.");
  });

  it("offers the five ratings with their words, and Not Observed where the question allows it", () => {
    renderForm();

    expect(choicesOf(/Shares knowledge/)).toEqual([...NUMBERS, "Not Observed"]);
    expect(choicesOf(/Meets commitments/)).toEqual(NUMBERS);
    expect(rating(/Meets commitments/, "4 Often")).toHaveTextContent("4Often");
  });

  it("holds one rating of a question, chosen by a click or with the arrow keys", async () => {
    renderForm({ initialAnswers: { [STRICT]: "3" } });
    expect(rating(/Meets commitments/, "3 Sometimes")).toBeChecked();

    await rate(/Meets commitments/, "4 Often");
    expect(rating(/Meets commitments/, "4 Often")).toBeChecked();
    expect(rating(/Meets commitments/, "3 Sometimes")).not.toBeChecked();

    await userEvent.setup().keyboard("{ArrowRight}");
    await waitFor(() => expect(rating(/Meets commitments/, "5 Always")).toBeChecked());
  });

  it("clears the answer of an optional rating, and never offers that for a required one", async () => {
    const optional = question(RATE, "Mentors others", "rating_scale", false);
    renderForm({ sections: [{ sectionId: guid(121), title: "Growth", questions: [optional, SECTIONS[0]!.questions[1]!] }] });
    expect(screen.queryByRole("button", { name: /Clear answer/ })).toBeNull();

    await rate(/Mentors others/, "2 Rarely");
    await rate(/Meets commitments/, "2 Rarely");
    expect(screen.getAllByRole("button", { name: /Clear answer/ })).toHaveLength(1);
    await userEvent.setup().click(button("Clear answer to Mentors others"));

    expect(within(ratings(/Mentors others/)).queryByRole("radio", { checked: true })).toBeNull();
    await userEvent.setup().click(button("Save as Draft"));
    expect(onSave.mock.calls[0]?.[0].answers.map((answer: { questionId: string }) => answer.questionId)).toEqual([STRICT]);
  });

  it("lays the ratings out in one row of equal tiles where there is room, however many there are", () => {
    renderForm();

    for (const name of [/Shares knowledge/, /Meets commitments/]) {
      expect(ratings(name)).toHaveClass("grid-cols-2", "@lg:grid-flow-col", "@lg:auto-cols-fr");
    }
    expect(rating(/Meets commitments/, "4 Often")).toHaveClass("min-h-14", "bg-muted", "border-border", "data-checked:border-primary");
  });

  it("rules off each question, and writes it in the question size under its number", () => {
    renderForm();

    const chip = screen.getByText("Question 1");
    expect(chip).toHaveClass("uppercase", "tracking-[0.08em]");
    expect(chip.closest("ol")).toHaveClass("divide-y");
    expect(screen.getByText("Shares knowledge", { exact: false, selector: "p" })).toHaveClass("text-pms-table", "font-semibold");
  });

  it("holds the written feedback in its own card, marked as optional", () => {
    renderForm();

    const card = within(screen.getByRole("region", { name: "Written Feedback" }));
    expect(card.getByText("Optional")).toBeTruthy();
    expect(card.getByRole("textbox", { name: "Written Feedback (optional)" })).toBeTruthy();
  });

  it("says that there is no written feedback to a reader who holds the answers", () => {
    renderForm({ isEditable: false, hasAnswers: true });

    const card = within(screen.getByRole("region", { name: "Written Feedback" }));
    expect(card.getByText("No written feedback.")).toBeTruthy();
    expect(card.queryByRole("textbox")).toBeNull();
  });

  it("claims nothing about the written feedback when the answers are withheld", () => {
    renderForm({ isEditable: false });

    expect(screen.queryByRole("region", { name: "Written Feedback" })).toBeNull();
    expect(screen.queryByText("No written feedback.")).toBeNull();
  });

  it("limits a written answer to what the API takes", () => {
    renderForm();

    expect(text(/Tell us more/).getAttribute("maxlength")).toBe("5000");
  });
});

describe("EvaluatorScoringForm progress", () => {
  it("counts the required questions answered, Not Observed among them", async () => {
    renderForm({ progressTitle: "Self-Assessment" });
    expect(completion().getByText("Self-Assessment")).toBeTruthy();
    expect(count("0 / 3")).toBeTruthy();
    expect(completion().getByText("Required questions answered")).toBeTruthy();
    expect(completion().getByText("0%")).toBeTruthy();
    expect(tiles()).toEqual(["0Answered", "3Unanswered"]);

    await rate(/Shares knowledge/, "Not Observed");
    await userEvent.setup().type(text(/Tell us more/), "An optional note counts for nothing.");

    expect(count("1 / 3")).toBeTruthy();
    expect(tiles()).toEqual(["1Answered", "2Unanswered"]);
    expect(completion().getByText("33%")).toBeTruthy();
    expect(completion().getByRole("progressbar", { name: "Required questions answered" })).toHaveAttribute("aria-valuenow", "33");
  });

  it("is complete with no required question", () => {
    renderForm({ sections: [{ sectionId: guid(121), title: "Notes", questions: [SECTIONS[0]!.questions[2]!] }] });

    expect(count("0 / 0")).toBeTruthy();
    expect(completion().getByText("100%")).toBeTruthy();
    expect(completion().queryByText(/Not Observed is a valid answer/)).toBeNull();
  });

  it("holds both actions, under the rule of the required questions", () => {
    renderForm();

    expect(completion().getByRole("button", { name: "Save as Draft" })).toBeTruthy();
    expect(completion().getByRole("button", { name: "Submit Review" })).toBeTruthy();
    expect(completion().getByText("Complete all required questions before submitting.")).toBeTruthy();
    expect(completion().queryByText(/Not Observed is a valid answer/)).toBeNull();
  });

  it("says what holds the caller back, in place of that rule", () => {
    renderForm({ note: "Waiting for the Self stage." });

    expect(completion().getByText("Waiting for the Self stage.")).toBeTruthy();
    expect(completion().queryByText(/before submitting/)).toBeNull();
  });

  it("says why a read only review cannot change, in the panel or, with no panel, over the questions", () => {
    const { unmount } = renderForm({ isEditable: false, initialAnswers: COMPLETE, note: "This review is submitted." });
    expect(completion().getByText("This review is submitted.")).toBeTruthy();
    unmount();

    renderForm({ isEditable: false, isRestricted: true, note: "This review is submitted.", summary: <p>Summary</p> });
    const words = screen.getByText("This review is submitted.");
    expect(screen.queryByRole("complementary", { name: "Review Progress" })).toBeNull();
    expect(screen.getByText("Summary").compareDocumentPosition(words) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe("EvaluatorScoringForm save and submit", () => {
  it("saves a draft with what is filled in, and says so", async () => {
    const success = vi.spyOn(toast, "success");
    renderForm();
    await rate(/Shares knowledge/, "Not Observed");
    await userEvent.setup().type(text(/Tell us more/), "Steady.");

    await userEvent.setup().click(button("Save as Draft"));

    expect(onSave).toHaveBeenCalledWith({
      writtenFeedback: "",
      answers: [
        { questionId: RATE, score: null, writtenAnswer: null, optionId: null, isNotObserved: true },
        { questionId: NOTE, score: null, writtenAnswer: "Steady.", optionId: null, isNotObserved: false },
      ],
    });
    await waitFor(() => expect(success).toHaveBeenCalledWith("Successfully Saved!", expect.objectContaining({ description: "The review has been successfully saved as a draft." })));
    expect(screen.queryByText("Draft saved.")).toBeNull();
  });

  it("asks for the required answers on their questions, before any confirmation", async () => {
    renderForm({ initialAnswers: { [RATE]: "4" } });

    await userEvent.setup().click(button("Submit Review"));

    expect(ratings(/Meets commitments/)).toHaveAttribute("aria-invalid", "true");
    expect(ratings(/Meets commitments/)).toHaveAccessibleDescription("Answer this question.");
    expect(ratings(/Shares knowledge/)).not.toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Answer every required question before you submit.")).toBeTruthy();
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(onSubmit).not.toHaveBeenCalled();
    // A closed section says how many of its questions have a problem.
    expect(within(section("Collaboration")).getByText("1 to fix")).toBeTruthy();
    expect(within(section("Ownership")).getByText("1 to fix")).toBeTruthy();
    await openSection("Ownership");
    expect(ratings(/Asks for help/)).toHaveAttribute("aria-invalid", "true");
  });

  it("opens the section of the first problem, and moves the focus there", async () => {
    renderForm({ initialAnswers: { [RATE]: "4", [CHOICE]: OFTEN } });
    await openSection("Ownership");

    fireEvent.click(button("Submit Review"));

    expect(section("Collaboration")).toHaveAttribute("aria-expanded", "true");
    await waitFor(() => expect(rating(/Meets commitments/, "1 Never")).toHaveFocus());
  });

  it("opens the section of a problem that the server found", async () => {
    onSave.mockResolvedValue({ message: "Some answers do not fit.", fieldErrors: { [SHORT]: "This text is not taken." } });
    renderForm();

    await userEvent.setup().click(button("Save as Draft"));

    expect(await screen.findByText("This text is not taken.")).toBeTruthy();
    expect(section("Ownership")).toHaveAttribute("aria-expanded", "true");
    await waitFor(() => expect(text(/One strength/)).toHaveFocus());
  });

  it("drops the problem of a question once it is answered, and keeps the others", async () => {
    renderForm();
    await userEvent.setup().click(button("Submit Review"));
    expect(ratings(/Meets commitments/)).toHaveAttribute("aria-invalid", "true");

    await rate(/Meets commitments/, "4 Often");

    expect(ratings(/Meets commitments/)).not.toHaveAttribute("aria-invalid", "true");
    expect(ratings(/Meets commitments/)).not.toHaveAccessibleDescription("Answer this question.");
    expect(ratings(/Shares knowledge/)).toHaveAttribute("aria-invalid", "true");
    await openSection("Ownership");
    expect(ratings(/Asks for help/)).toHaveAttribute("aria-invalid", "true");
  });

  it("drops the words about required questions once every one is answered", async () => {
    renderForm({ initialAnswers: { [RATE]: "4", [CHOICE]: OFTEN } });
    await userEvent.setup().click(button("Submit Review"));
    const words = "Answer every required question before you submit.";
    expect(screen.getByText(words)).toBeTruthy();

    await rate(/Meets commitments/, "5 Always");

    expect(screen.queryByText(words)).toBeNull();
  });

  // `fireEvent.click` moves no focus, as a click in Safari does not.
  it("moves the focus to the first rating with a problem, and chooses nothing", async () => {
    renderForm();
    await userEvent.setup().type(text(/Tell us more/), "x");

    fireEvent.click(button("Submit Review"));

    await waitFor(() => expect(rating(/Shares knowledge/, "1 Never")).toHaveFocus());
    expect(within(ratings(/Shares knowledge/)).queryByRole("radio", { checked: true })).toBeNull();
  });

  it("moves the focus to a list with a problem when the ratings are answered", async () => {
    renderForm({ initialAnswers: { [RATE]: "4", [STRICT]: "4" } });

    fireEvent.click(button("Submit Review"));

    await waitFor(() => expect(section("Ownership")).toHaveAttribute("aria-expanded", "true"));
    await waitFor(() => expect(rating(/Asks for help/, "Often")).toHaveFocus());
  });

  it("asks before it submits, then sends the answers once", async () => {
    renderForm({ initialAnswers: COMPLETE });

    await userEvent.setup().click(button("Submit Review"));
    const dialog = within(await screen.findByRole("alertdialog"));
    expect(dialog.getByText("You won't be able to change your answers after submitting.")).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
    await userEvent.setup().click(dialog.getByRole("button", { name: "Submit" }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0]?.[0].answers).toHaveLength(3);
    expect(await screen.findByText("Review submitted.")).toBeTruthy();
  });

  it("sends nothing when the confirmation is cancelled", async () => {
    renderForm({ initialAnswers: COMPLETE });

    await userEvent.setup().click(button("Submit Review"));
    await userEvent.setup().click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Cancel" }));

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("shows a refusal, puts a field problem on its question, and keeps the input", async () => {
    onSave.mockResolvedValue({ message: "Some answers do not fit.", fieldErrors: { [NOTE]: "This text is not taken." } });
    renderForm();
    await userEvent.setup().type(text(/Tell us more/), "Steady.");

    await userEvent.setup().click(button("Save as Draft"));

    expect(await screen.findByText("Some answers do not fit.")).toBeTruthy();
    expect(screen.getByText("This text is not taken.")).toBeTruthy();
    expect(text(/Tell us more/).getAttribute("aria-invalid")).toBe("true");
    expect((text(/Tell us more/) as HTMLTextAreaElement).value).toBe("Steady.");
  });

  it("says that something went wrong when the action itself fails", async () => {
    onSave.mockRejectedValue(new Error("network"));
    renderForm();

    await userEvent.setup().click(button("Save as Draft"));

    expect(await screen.findByText("Something went wrong. Try again.")).toBeTruthy();
  });

  it("disables both actions while one runs, and keeps the focus on the one that was pressed", async () => {
    onSave.mockReturnValue(new Promise(() => {}));
    renderForm();
    const user = userEvent.setup();

    await user.click(button("Save as Draft"));

    await waitFor(() => expect(button("Save as Draft").getAttribute("aria-disabled")).toBe("true"));
    expect(button("Submit Review").getAttribute("aria-disabled")).toBe("true");
    // The `disabled` attribute would drop the focus to the page body in a browser.
    expect(button("Save as Draft").hasAttribute("disabled")).toBe(false);
    expect(document.activeElement).toBe(button("Save as Draft"));
    await user.click(button("Save as Draft"));
    expect(onSave).toHaveBeenCalledTimes(1);
  });
});

describe("EvaluatorScoringForm focus after a result", () => {
  async function submitAndConfirm() {
    const user = userEvent.setup();
    await user.click(button("Submit Review"));
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Submit" }));
  }

  it("returns to Submit review after a refusal", async () => {
    onSubmit.mockImplementation(
      () => new Promise((resolve) => setTimeout(() => resolve({ message: "The goals are not verified.", fieldErrors: {} }), 50)),
    );
    renderForm({ initialAnswers: COMPLETE });

    await submitAndConfirm();
    await screen.findByText("The goals are not verified.");

    await waitFor(() => expect(document.activeElement).toBe(button("Submit Review")));
  });

  it("moves to the result once the submitted review has no more actions", async () => {
    const view = renderForm({ initialAnswers: COMPLETE });

    await submitAndConfirm();
    await screen.findByText("Review submitted.");
    view.rerender(<EvaluatorScoringForm {...view.props} isEditable={false} />);

    await waitFor(() => expect(document.activeElement?.textContent).toBe("Review submitted."));
  });
});

describe("EvaluatorScoringForm layout", () => {
  it("scrolls the review between the header and the progress, which stay in place", () => {
    renderForm({ header: <h1>Assessment Details</h1>, summary: <p>Summary</p>, history: <p>Earlier</p> });
    const body = screen.getByRole("region", { name: "Assessment" });

    expect(body).toHaveAttribute("tabindex", "0");
    expect(body).toHaveClass("relative", "split:overflow-y-auto");
    // A narrow progress column leaves the review room for its facts in one row at 1440.
    expect(body.parentElement).toHaveClass("split:grid-cols-[minmax(0,1fr)_18rem]");
    expect(screen.getByRole("complementary", { name: "Review Progress" }).parentElement).toHaveClass("relative", "split:overflow-y-auto");
    for (const words of ["Summary", "Earlier"]) expect(within(body).getByText(words)).toBeTruthy();
    expect(within(body).getByRole("heading", { name: "Behavioral Performance" })).toBeTruthy();
    expect(within(body).queryByRole("heading", { name: "Assessment Details" })).toBeNull();
    expect(within(body).queryByRole("complementary", { name: "Review Progress" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Assessment Details" }).closest('[data-slot="sticky-page-header"]')).toContainElement(
      backLink(),
    );
  });
});

describe("EvaluatorScoringForm leaving", () => {
  const unloadIsBlocked = () => {
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  };

  it("goes back to the list at once when nothing changed", async () => {
    renderForm({ initialAnswers: COMPLETE });

    // The link goes by itself: the form only keeps it from going when it has something to ask.
    expect(backLink()).toHaveAttribute("href", BACK);
    expect(fireEvent.click(backLink())).toBe(true);
    expect(unloadIsBlocked()).toBe(false);
  });

  it("asks before it discards changes, and warns on a tab close", async () => {
    renderForm();
    await userEvent.setup().type(text(/Tell us more/), "Draft");
    expect(unloadIsBlocked()).toBe(true);

    expect(fireEvent.click(backLink())).toBe(false);
    expect(push).not.toHaveBeenCalled();
    await userEvent.setup().click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Discard Changes" }));

    expect(push).toHaveBeenCalledWith(BACK);
    expect((text(/Tell us more/) as HTMLTextAreaElement).value).toBe("");
  });

  it("is clean again once the saved answers arrive from the server", async () => {
    const view = renderForm();
    await userEvent.setup().type(text(/Tell us more/), "Steady.  ");

    view.rerender(<EvaluatorScoringForm {...view.props} initialAnswers={{ [NOTE]: "Steady." }} />);
    expect(fireEvent.click(backLink())).toBe(true);
  });
});

describe("EvaluatorScoringForm read only", () => {
  it("shows the saved answers as words, with no control to change them", async () => {
    renderForm({
      isEditable: false,
      initialAnswers: { [RATE]: "not_observed", [STRICT]: "5", [CHOICE]: OFTEN, [NOTE]: "Steady." },
    });

    for (const answer of ["Not Observed", "5 · Always", "Steady."]) {
      expect(screen.getByText(answer)).toBeTruthy();
    }
    // The progress counts the saved answers, and offers nothing to do with them.
    expect(tiles()).toEqual(["3Answered", "0Unanswered"]);
    expect(completion().queryByRole("button")).toBeNull();
    expect(completion().queryByText(/before submitting|Not Observed is a valid answer/)).toBeNull();
    expect(screen.queryByRole("radiogroup")).toBeNull();
    await openSection("Ownership");
    for (const answer of ["Often", "No answer"]) expect(screen.getByText(answer)).toBeTruthy();
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("button", { name: /Save draft|Submit review/ })).toBeNull();
    expect(backLink()).toBeTruthy();
  });

  // The panel stays in place for every review that the caller may read, answered or not.
  it("keeps the progress where there is no answer to count yet", () => {
    renderForm({ isEditable: false });

    expect(screen.getByRole("complementary", { name: "Review Progress" })).toBeTruthy();
  });

  it("shows no questions card to a reader who may not read the review", () => {
    renderForm({ sections: [], isEditable: false, isRestricted: true });

    expect(screen.queryByRole("heading", { name: "Behavioral Performance" })).toBeNull();
  });

  it("says that the template has no question", () => {
    renderForm({ sections: [], isEditable: false });

    expect(screen.getByText("This review has no questions.")).toBeTruthy();
  });
});
