import { useState, type FormEvent } from "react";
import { Input, Textarea, Button } from "@/design-system";

const initialFormState = { title: "", details: "" };

type NewCardFormProps = {
  onAdd: (title: string, details: string) => void;
};

export const NewCardForm = ({ onAdd }: NewCardFormProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [formState, setFormState] = useState(initialFormState);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!formState.title.trim()) {
      return;
    }
    onAdd(formState.title.trim(), formState.details.trim());
    setFormState(initialFormState);
    setIsOpen(false);
  };

  return (
    <div className="mt-4">
      {isOpen ? (
        <form onSubmit={handleSubmit} className="space-y-3">
          <Input
            value={formState.title}
            onChange={(event) =>
              setFormState((prev) => ({ ...prev, title: event.target.value }))
            }
            placeholder="Card title"
            size="small"
            required
          />
          <Textarea
            value={formState.details}
            onChange={(event) =>
              setFormState((prev) => ({ ...prev, details: event.target.value }))
            }
            placeholder="Details"
            rows={3}
          />
          <div className="flex items-center gap-2">
            <Button type="submit" variant="filled" color="secondary" size="small">
              Add card
            </Button>
            <Button
              type="button"
              variant="outlined"
              color="neutral"
              size="small"
              onClick={() => {
                setIsOpen(false);
                setFormState(initialFormState);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <Button
          type="button"
          variant="outlined"
          color="primary"
          size="small"
          fullWidth
          startIcon="add"
          onClick={() => setIsOpen(true)}
        >
          Add a card
        </Button>
      )}
    </div>
  );
};
