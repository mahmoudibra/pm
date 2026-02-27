# Design System

This design system follows Material Design principles and provides a consistent, reusable component library for the Kanban Studio application.

## Philosophy

1. **Material Design Principles** - Based on Google's Material Design guidelines
2. **Consistency** - Uniform look and feel across all components
3. **Accessibility** - ARIA labels, keyboard navigation, and semantic HTML
4. **Themeable** - Centralized theme configuration for easy customization
5. **Reusable** - DRY principle applied to all UI components

## Structure

```
src/design-system/
├── index.ts              # Main export file
├── theme.ts              # Theme configuration (colors, spacing, typography, etc.)
└── components/
    ├── Icon.tsx          # SVG icon library
    ├── IconButton.tsx    # Icon-based button component
    ├── Button.tsx        # Primary button component
    ├── Input.tsx         # Text input component
    ├── Textarea.tsx      # Multi-line text input
    └── Card.tsx          # Card surface component
```

## Theme System

### Colors

The theme provides semantic color tokens:

- **Primary** - Blue accent (`#209dd7`)
- **Secondary** - Purple accent (`#753991`)
- **Accent** - Yellow highlight (`#ecad0a`)
- **Text** - Primary, secondary, and disabled states
- **Surface** - Background and elevated surfaces
- **Error/Success** - Semantic feedback colors

### Spacing

Use the 8px grid system:
- `theme.spacing(1)` = 8px
- `theme.spacing(2)` = 16px
- `theme.spacing(3)` = 24px
- etc.

### Elevation

Material Design elevation system (0-5):
- `--elevation-0` - No shadow
- `--elevation-1` - Subtle (hover states)
- `--elevation-2` - Raised (cards at rest)
- `--elevation-3` - Floating (cards on hover)
- `--elevation-4` - Modal dialogs
- `--elevation-5` - Drawers and overlays

### Typography

Two font families:
- **Display** - Space Grotesk (headings, titles)
- **Body** - Manrope (body text, UI)

Font sizes: xs, sm, base, lg, xl, 2xl, 3xl, 4xl

## Components

### Icon

SVG icon library with predefined icons.

```tsx
import { Icon } from '@/design-system';

<Icon name="delete" size={20} />
<Icon name="add" size={16} className="text-blue-500" />
```

**Available icons**: delete, close, add, chat, send, check, edit, more-vert, drag-indicator

### IconButton

Circular icon button for actions.

```tsx
import { IconButton } from '@/design-system';

<IconButton
  icon="delete"
  size="medium"
  variant="danger"
  onClick={handleDelete}
  aria-label="Delete item"
/>
```

**Props**:
- `icon` - Icon name
- `size` - small | medium | large
- `variant` - default | danger
- `aria-label` - Required for accessibility

### Button

Primary action button with multiple variants.

```tsx
import { Button } from '@/design-system';

<Button
  variant="filled"
  color="primary"
  size="medium"
  startIcon="add"
  onClick={handleClick}
>
  Add Item
</Button>
```

**Props**:
- `variant` - filled | outlined | text
- `color` - primary | secondary | neutral
- `size` - small | medium | large
- `startIcon/endIcon` - Optional icon on left/right
- `fullWidth` - Stretch to container width

### Input

Text input field with consistent styling.

```tsx
import { Input } from '@/design-system';

<Input
  value={value}
  onChange={handleChange}
  placeholder="Enter text"
  size="medium"
  required
/>
```

**Props**:
- `type` - text | password | email
- `size` - small | medium | large
- `required/disabled/autoFocus` - Standard input attributes

### Textarea

Multi-line text input.

```tsx
import { Textarea } from '@/design-system';

<Textarea
  value={details}
  onChange={handleChange}
  placeholder="Add details"
  rows={4}
/>
```

### Card

Surface component for content containers.

```tsx
import { Card } from '@/design-system';

<Card variant="elevated" padding="medium">
  <h3>Card Title</h3>
  <p>Card content</p>
</Card>
```

**Props**:
- `variant` - elevated | outlined | filled
- `padding` - none | small | medium | large
- `onClick` - Makes card clickable with hover effect

## Usage Examples

### Replacing raw buttons

Before:
```tsx
<button className="rounded-full bg-blue-500 px-4 py-2 text-white">
  Submit
</button>
```

After:
```tsx
<Button variant="filled" color="primary" size="medium">
  Submit
</Button>
```

### Icon buttons instead of text

Before:
```tsx
<button onClick={handleDelete}>Delete</button>
```

After:
```tsx
<IconButton icon="delete" variant="danger" onClick={handleDelete} aria-label="Delete item" />
```

### Consistent inputs

Before:
```tsx
<input
  className="rounded-xl border px-4 py-3..."
  value={value}
  onChange={onChange}
/>
```

After:
```tsx
<Input value={value} onChange={onChange} size="medium" />
```

## Theming

To change the theme across the entire application, modify `src/design-system/theme.ts` or update CSS variables in `src/app/globals.css`.

### CSS Variables

All theme tokens are available as CSS variables:

```css
:root {
  --primary-blue: #209dd7;
  --secondary-purple: #753991;
  --accent-yellow: #ecad0a;
  --text-primary: #032147;
  --surface: #f7f8fb;
  --elevation-2: 0 4px 8px rgba(3, 33, 71, 0.08);
  /* ... more tokens */
}
```

To change the primary color, simply update `--primary-blue` and all components using that color will update automatically.

## Best Practices

1. **Always use design system components** - Avoid creating one-off styled elements
2. **Use semantic color tokens** - Use `--primary-blue` instead of hardcoded hex values
3. **Maintain consistency** - Use defined spacing, typography, and elevation values
4. **Accessibility first** - Include aria-labels on all interactive elements
5. **Responsive design** - Components adapt to different screen sizes

## Material Design Resources

- [Material Design Guidelines](https://m3.material.io/)
- [Elevation System](https://m3.material.io/styles/elevation/overview)
- [Color System](https://m3.material.io/styles/color/overview)
- [Typography](https://m3.material.io/styles/typography/overview)
