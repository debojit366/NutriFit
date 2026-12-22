import { useState } from 'react';
import toast from 'react-hot-toast';

export default function GroceryCheck({ storageKey, name, quantity }) {
  const [checked, setChecked] = useState(() => {
    try {
      return localStorage.getItem(storageKey) === 'true';
    } catch {
      return false;
    }
  });

  function toggle(event) {
    const next = event.target.checked;
    setChecked(next);
    try {
      if (next) localStorage.setItem(storageKey, 'true');
      else localStorage.removeItem(storageKey);
    } catch {
      toast.error('This browser could not save your shopping progress.');
    }
  }

  return (
    <label className="flex flex-1 cursor-pointer items-start gap-3">
      <input type="checkbox" className="mt-1 h-4 w-4 accent-green-600" checked={checked} onChange={toggle} />
      <span>
        <span className={checked ? 'block text-gray-500 line-through' : 'block font-medium text-gray-900'}>
          {name}
        </span>
        <span className="block text-sm text-gray-600">{quantity}</span>
      </span>
    </label>
  );
}
