import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import ItemStatisticsTable from "main/components/Statistics/ItemStatisticsTable";
import { statisticsFixtures } from "fixtures/statisticsFixtures";

describe("ItemStatisticsTable tests", () => {
  test("renders all columns and data", () => {
    render(
      <MemoryRouter>
        <ItemStatisticsTable items={statisticsFixtures.threeBestItems} />
      </MemoryRouter>,
    );

    const testId = "ItemStatisticsTable";
    expect(
      screen.getByTestId(`${testId}-cell-row-0-col-itemName`),
    ).toHaveTextContent("Waffle");
    expect(
      screen.getByTestId(`${testId}-cell-row-0-col-diningCommonsCode`),
    ).toHaveTextContent("carrillo");
    expect(
      screen.getByTestId(`${testId}-cell-row-0-col-mealCode`),
    ).toHaveTextContent("breakfast");
    expect(
      screen.getByTestId(`${testId}-cell-row-0-col-station`),
    ).toHaveTextContent("Bakery");
    expect(
      screen.getByTestId(`${testId}-cell-row-0-col-averageStars`),
    ).toHaveTextContent("4.90");
    expect(
      screen.getByTestId(`${testId}-cell-row-0-col-reviewCount`),
    ).toHaveTextContent("12");
    expect(
      screen.getByTestId(`${testId}-cell-row-0-col-comments`),
    ).toHaveTextContent("So good! | Best waffle on campus");

    expect(
      screen.getByTestId(`${testId}-cell-row-2-col-itemName`),
    ).toHaveTextContent("Pizza");
    expect(
      screen.getByTestId(`${testId}-cell-row-2-col-averageStars`),
    ).toHaveTextContent("4.20");
  });

  test("links each item name to its reviews page", () => {
    render(
      <MemoryRouter>
        <ItemStatisticsTable items={statisticsFixtures.threeBestItems} />
      </MemoryRouter>,
    );

    const first = screen.getByTestId("ItemStatisticsTable-link-row-0");
    expect(first).toHaveTextContent("Waffle");
    expect(first).toHaveAttribute("href", "/reviews/1");
    expect(
      screen.getByTestId("ItemStatisticsTable-link-row-2"),
    ).toHaveAttribute("href", "/reviews/3");
  });

  test("shows a placeholder when an item has no comments", () => {
    render(
      <MemoryRouter>
        <ItemStatisticsTable items={statisticsFixtures.threeBestItems} />
      </MemoryRouter>,
    );

    const testId = "ItemStatisticsTable";
    // Soup has an explicit empty comments array; Pizza has no comments field at all.
    expect(
      screen.getByTestId(`${testId}-cell-row-1-col-comments`),
    ).toHaveTextContent("—");
    expect(
      screen.getByTestId(`${testId}-cell-row-2-col-comments`),
    ).toHaveTextContent("—");
  });

  test("renders headers correctly", () => {
    render(
      <MemoryRouter>
        <ItemStatisticsTable items={statisticsFixtures.threeBestItems} />
      </MemoryRouter>,
    );

    expect(
      screen.getByTestId("ItemStatisticsTable-header-itemName"),
    ).toHaveTextContent("Item");
    expect(
      screen.getByTestId("ItemStatisticsTable-header-diningCommonsCode"),
    ).toHaveTextContent("Dining Commons");
    expect(
      screen.getByTestId("ItemStatisticsTable-header-mealCode"),
    ).toHaveTextContent("Meal");
    expect(
      screen.getByTestId("ItemStatisticsTable-header-station"),
    ).toHaveTextContent("Station");
    expect(
      screen.getByTestId("ItemStatisticsTable-header-averageStars"),
    ).toHaveTextContent("Average Score");
    expect(
      screen.getByTestId("ItemStatisticsTable-header-reviewCount"),
    ).toHaveTextContent("Reviews");
    expect(
      screen.getByTestId("ItemStatisticsTable-header-comments"),
    ).toHaveTextContent("Comments");
  });

  test("accepts a custom testIdPrefix", () => {
    render(
      <MemoryRouter>
        <ItemStatisticsTable
          items={statisticsFixtures.threeBestItems}
          testIdPrefix="CustomPrefix"
        />
      </MemoryRouter>,
    );

    expect(
      screen.getByTestId("CustomPrefix-cell-row-0-col-itemName"),
    ).toHaveTextContent("Waffle");
    expect(screen.getByTestId("CustomPrefix-link-row-0")).toBeInTheDocument();
  });
});
