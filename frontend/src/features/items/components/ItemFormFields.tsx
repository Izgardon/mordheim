import { CheckboxField } from "@components/checkbox";
import { Input } from "@components/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@components/select";

import {
  CatalogueField,
  CatalogueNameField,
  TEXTAREA,
} from "@/features/catalogue/components/form-layout";

import type { ItemTextField } from "../utils/item-form-values";
import PriceRowsField from "./PriceRowsField";
import RulesField from "./RulesField";

import type { ItemFormState } from "../hooks/useItemForm";

type ItemFormFieldsProps = {
  form: ItemFormState;
  /** The dialog's ids say which mode it is in ("-create"). */
  idSuffix?: string;
  /** Advanced: every price row with who may buy it, the source and link, rule notes, flavour. */
  advanced?: boolean;
};

/**
 * A house item's fields (the items rebuild): name, type and subtype (picked for weapons, armour
 * and animals, written for the rest) and figures; its rules, shared or its own, with D6 tables;
 * one price (Simple), or its price rows with who may buy each, where it comes from (source, link)
 * and its rule notes and flavour side by side at the foot (Advanced; William, 7 Nov 2026).
 */
export default function ItemFormFields({
  form,
  idSuffix = "",
  advanced = true,
}: ItemFormFieldsProps) {
  const { values } = form;
  const id = (name: string) => `item-${name}${idSuffix}`;
  const options = (list: string[]) =>
    list.map((option) => (
      <SelectItem key={option} value={option}>
        {option}
      </SelectItem>
    ));
  const text = (field: ItemTextField, label: string, placeholder?: string) => (
    <CatalogueField layout="dialog" label={label} htmlFor={id(field)}>
      <Input
        id={id(field)}
        value={values[field]}
        onChange={(event) => form.setValue(field, event.target.value)}
        placeholder={placeholder}
      />
    </CatalogueField>
  );
  const longText = (field: "flavour" | "notes", label: string) => (
    <CatalogueField layout="dialog" label={label} htmlFor={id(field)}>
      <textarea
        id={id(field)}
        value={values[field]}
        onChange={(event) => form.setValue(field, event.target.value)}
        className={TEXTAREA.replace("min-h-[120px]", "min-h-[80px]")}
      />
    </CatalogueField>
  );

  return (
    <>
      <CatalogueNameField
        layout="dialog"
        id={id("name")}
        value={values.name}
        onChange={(value) => form.setValue("name", value)}
        error={form.fieldErrors.name}
        nameTaken={form.nameTaken}
        placeholder="Item name"
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <CatalogueField layout="dialog" label="Type" htmlFor={id("type")}>
          <Select value={values.type} onValueChange={form.setType}>
            <SelectTrigger id={id("type")}>
              <SelectValue placeholder="Select a type" />
            </SelectTrigger>
            <SelectContent>{options(form.typeOptions)}</SelectContent>
          </Select>
        </CatalogueField>
        {form.subtypeOptions.length ? (
          <CatalogueField layout="dialog" label="Subtype" htmlFor={id("subtype")}>
            <Select
              value={values.subtype}
              onValueChange={(value) => {
                form.setValue("subtype", value);
                // a range typed for a ranged weapon doesn't follow it to Melee
                if (value === "Melee" && value !== values.subtype) form.setValue("range", "");
              }}
            >
              <SelectTrigger id={id("subtype")}>
                <SelectValue placeholder="Select a subtype" />
              </SelectTrigger>
              <SelectContent>{options(form.subtypeOptions)}</SelectContent>
            </Select>
          </CatalogueField>
        ) : (
          // William, 7 Nov 2026: "miscellaneous adjacent box should be called Subtype not variant"
          text("subtype", "Subtype")
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {/* a melee weapon is always close combat (William, 9 Dec 2026: "it doesn't need a range
            field"): its range saves as Close Combat, or the reach it already holds (item-form-values) */}
        {values.type === "Weapon" && values.subtype !== "Melee"
          ? text("range", "Range", 'Close Combat or 24"')
          : null}
        {values.type === "Weapon" ? text("strength", "Strength", "As user") : null}
        {values.type === "Armour" ? text("save", "Save", "6+") : null}
      </div>
      {values.type === "Miscellaneous" ? (
        <CheckboxField
          id={`item-single-use${idSuffix}`}
          checked={values.singleUse}
          onChange={(event) => form.setSingleUse(event.target.checked)}
        >
          Single use
        </CheckboxField>
      ) : null}
      <RulesField
        rules={values.rules}
        shared={form.shared}
        onChange={form.setRules}
        errorOf={form.errorOf}
        idPrefix={`item-rule${idSuffix}`}
      />
      <PriceRowsField
        campaignId={form.campaignId}
        rows={values.prices}
        onChange={form.setPrices}
        errorOf={form.errorOf}
        path="availabilities"
        idPrefix={`item-price${idSuffix}`}
        simple={!advanced}
      />
      {advanced ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            {text("source", "Source")}
            {text("linkUrl", "Link", "https://…")}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {longText("notes", "Rule notes")}
            {longText("flavour", "Flavour")}
          </div>
        </>
      ) : null}
    </>
  );
}
