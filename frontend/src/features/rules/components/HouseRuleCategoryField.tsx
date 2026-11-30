import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@components/select";

import { HOUSE_RULE_CATEGORIES } from "../house-rule-categories";

/** The house rule forms' Category: one of the set categories. */
export default function HouseRuleCategoryField({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="text-[11px] font-bold uppercase tracking-[0.12em] text-faint">
        Category
      </label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} aria-label="Category">
          <SelectValue placeholder="Pick a category" />
        </SelectTrigger>
        <SelectContent>
          {HOUSE_RULE_CATEGORIES.map((category) => (
            <SelectItem key={category.id} value={category.id}>
              {category.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
