type Choice = string | { value: string; label: string };

export function ChoiceField({
  label,
  name,
  options,
  initial,
  onChange,
}: {
  label: string;
  name: string;
  options: Choice[];
  initial: string;
  onChange?: (value: string) => void;
}) {
  return (
    <fieldset className="choice-field">
      <legend>{label}</legend>
      <div>
        {options.map((option) => {
          const { value, label: title } =
            typeof option === "string"
              ? { value: option, label: option }
              : option;
          return (
            <label key={value}>
              <input
                name={name}
                type="radio"
                value={value}
                defaultChecked={initial === value}
                onChange={() => onChange?.(value)}
              />
              {title}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
