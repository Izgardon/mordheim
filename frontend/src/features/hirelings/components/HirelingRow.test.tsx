import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ReferenceList } from "@/features/reference/ReferenceList";
import { hiredSword } from "@/test/catalogue-fixtures";

import { blankFee } from "../fees";
import HirelingRow, { hirelingColumns } from "./HirelingRow";

const NO_SORT = { direction: null, onSort: () => {} };

function renderRow(entry = hiredSword(), isMobile = true) {
  render(
    <ReferenceList
      nameLabel="Hired sword"
      columns={
        isMobile ? undefined : hirelingColumns({ hire: NO_SORT, upkeep: NO_SORT, rating: NO_SORT })
      }
      isEmpty={false}
    >
      <HirelingRow entry={entry} warning="" isMobile={isMobile} open={false} onToggle={() => {}}>
        {null}
      </HirelingRow>
    </ReferenceList>
  );
}

describe("HirelingRow", () => {
  it("reads a phone's upkeep in words: no upkeep, never 'upkeep None'", () => {
    renderRow(hiredSword({ upkeep_fee: { ...blankFee(), kind: "none" } }));
    expect(screen.getByText("no upkeep")).toBeInTheDocument();
    expect(screen.queryByText(/upkeep None/)).not.toBeInTheDocument();
  });

  it("writes a fee with dice as the store writes a price", () => {
    renderRow(hiredSword({ hire_fee: { ...blankFee(), gold: 20, dice: 1 } }));
    expect(screen.getByText("20 + D6 gc")).toBeInTheDocument();
    expect(screen.getByText("upkeep 30 gc")).toBeInTheDocument();
  });

  it("sets a fee in resources a part to a line on the web, never running into the next column", () => {
    const fee = {
      ...blankFee(),
      gold: 90,
      resources: [{ resource: "Campaign points", amount: 5 }],
    };
    renderRow(hiredSword({ hire_fee: fee }), false);
    expect(screen.getByText("90 gc")).toBeInTheDocument();
    expect(screen.getByText("+ 5 Campaign points")).toBeInTheDocument();
  });
});
