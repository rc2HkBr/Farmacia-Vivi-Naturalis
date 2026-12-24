import React from 'react';
import { ToggleButton, ToggleButtonGroup } from '@heroui/react';

// o React Aria não aceita chave vazia; "" (= todas) viaja com este nome
const EMPTY_KEY = '__todas';
const toKey = (value) => (value === '' || value == null ? EMPTY_KEY : String(value));

/**
 * Escolha única em pílulas (HeroUI ToggleButtonGroup).
 * options: [{ value, label, disabled?, ariaLabel? }]
 */
export function ChoiceChips({ label, options, value, onChange, size = 'sm', className = '' }) {
  return (
    <ToggleButtonGroup
      aria-label={label}
      className={`choice-chips ${className}`.trim()}
      selectionMode="single"
      disallowEmptySelection
      isDetached
      size={size}
      selectedKeys={[toKey(value)]}
      onSelectionChange={(keys) => {
        const [key] = [...keys];
        const next = options.find((option) => toKey(option.value) === key);
        if (next && toKey(next.value) !== toKey(value)) onChange(next.value);
      }}
    >
      {options.map((option) => (
        <ToggleButton
          key={toKey(option.value)}
          id={toKey(option.value)}
          isDisabled={option.disabled}
          aria-label={option.ariaLabel}
        >
          {option.label}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}
