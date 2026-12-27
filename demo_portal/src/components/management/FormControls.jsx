import React, { useState, useRef, useEffect } from 'react';
import { CATEGORIES } from '../../constants/categoryData';

const REGION_OPTIONS = ['ALL', 'US', 'APAC', 'JP'];
const CATEGORY_OPTIONS = CATEGORIES.map(({ name }) => name);

function getOptions(entries, field, defaultValues = []) {
  const defaultKeys = new Set(defaultValues.map((value) => value.toLowerCase()));
  const values = new Map();

  entries.forEach((entry) => {
    const value = (entry[field] || entry[field.toLowerCase()] || '').toString().trim();
    const key = value.toLowerCase();
    if (value && !defaultKeys.has(key) && !values.has(key)) {
      values.set(value.toLowerCase(), value);
    }
  });

  return [...defaultValues, ...[...values.values()].sort((a, b) => a.localeCompare(b))];
}

/**
 * Custom Combobox Component (Input + Searchable/Clickable Dropdown Menu)
 */
function CustomCombobox({
  id,
  name,
  value,
  onChange,
  options,
  placeholder,
  maxLength,
  required,
  error
}) {
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredOptions = options.filter((opt) =>
    opt.toLowerCase().includes((value || '').toLowerCase())
  );

  const handleSelectOption = (optionValue) => {
    onChange({ target: { name, value: optionValue } });
    setIsOpen(false);
  };

  return (
    <div className="combobox-wrapper" ref={wrapperRef} style={{ position: 'relative' }}>
      <input
        type="text"
        id={id}
        name={name}
        maxLength={maxLength}
        value={value || ''}
        onChange={(e) => {
          onChange(e);
          setIsOpen(true);
        }}
        onClick={() => setIsOpen(true)}
        onFocus={() => setIsOpen(true)}
        placeholder={placeholder}
        autoComplete="off"
        required={required}
        className="combobox-input"
      />
      
      {/* Dropdown Toggle Icon */}
      <span 
        className="combobox-arrow"
        onClick={() => setIsOpen((prev) => !prev)}
      >
        &#9660;
      </span>

      {/* Menu List */}
      {isOpen && (
        <ul className="combobox-dropdown">
          {filteredOptions.length > 0 ? (
            filteredOptions.map((opt) => (
              <li
                key={opt}
                className={`combobox-option ${opt === value ? 'selected' : ''}`}
                onMouseDown={() => handleSelectOption(opt)}
              >
                {opt}
              </li>
            ))
          ) : (
            <li className="combobox-option-custom">
              Press enter to use custom value: "<strong>{value}</strong>"
            </li>
          )}
        </ul>
      )}

      {error && <span className="field-error">{error}</span>}
    </div>
  );
}

export default function FormControls({ formData, handleChange, errors, entries = [] }) {
  const [showPassword, setShowPassword] = useState(false);
  const regionOptions = getOptions(entries, 'Region', REGION_OPTIONS)
    .filter((region) => region.toLowerCase() !== 'emea');
  const categoryOptions = getOptions(entries, 'Category', CATEGORY_OPTIONS);

  const togglePasswordVisibility = () => {
    setShowPassword((prev) => !prev);
  };

  return (
    <div className="form-controls-container">
      {/* 1. Region Combobox */}
      <div className="form-group">
        <div className="label-wrapper">
          <label htmlFor="Region">Region *</label>
          <span className="char-count">{(formData.Region || '').length}/20</span>
        </div>
        <CustomCombobox
          id="Region"
          name="Region"
          maxLength={20}
          value={formData.Region}
          onChange={handleChange}
          options={regionOptions}
          placeholder="Select or type a region..."
          required
          error={errors?.Region}
        />
      </div>

      {/* 2. Category Combobox */}
      <div className="form-group">
        <div className="label-wrapper">
          <label htmlFor="Category">Category *</label>
          <span className="char-count">{(formData.Category || '').length}/60</span>
        </div>
        <CustomCombobox
          id="Category"
          name="Category"
          maxLength={60}
          value={formData.Category}
          onChange={handleChange}
          options={categoryOptions}
          placeholder="Select or type a category..."
          required
          error={errors?.Category}
        />
      </div>

      {/* 3. Name */}
      <div className="form-group">
        <div className="label-wrapper">
          <label htmlFor="Name">Demo Name *</label>
          <span className="char-count">{(formData.Name || '').length}/60</span>
        </div>
        <input 
          type="text" 
          id="Name" 
          name="Name" 
          maxLength={60}
          value={formData.Name || ''} 
          onChange={handleChange} 
          placeholder="e.g. Flight Tracker 3D" 
          required 
        />
        {errors?.Name && <span className="field-error">{errors.Name}</span>}
      </div>

      {/* 4. Description */}
      <div className="form-group">
        <div className="label-wrapper">
          <label htmlFor="Description">Description</label>
          <span className="char-count">{(formData.Description || '').length}/250</span>
        </div>
        <textarea 
          id="Description" 
          name="Description" 
          maxLength={250}
          value={formData.Description || ''} 
          onChange={handleChange} 
          rows="3" 
          placeholder="Brief summary of capabilities..." 
        />
      </div>

      {/* 5. How-To */}
      <div className="form-group">
        <div className="label-wrapper">
          <label htmlFor="How-To">How-To</label>
          <span className="char-count">{(formData['How-To'] || '').length}/500</span>
        </div>
        <textarea 
          id="How-To" 
          name="How-To" 
          maxLength={500}
          value={formData['How-To'] || ''} 
          onChange={handleChange} 
          rows="3" 
          placeholder="Usage instructions or quickstart guide..." 
        />
      </div>

      {/* 6. URL */}
      <div className="form-group">
        <label htmlFor="URL">Demo URL *</label>
        <input 
          type="url" 
          id="URL" 
          name="URL" 
          value={formData.URL || ''} 
          onChange={handleChange} 
          placeholder="https://..." 
          required 
        />
        {errors?.URL && <span className="field-error">{errors.URL}</span>}
      </div>

      {/* 7. Status */}
      <div className="form-group">
        <label htmlFor="Status">Status *</label>
        <select id="Status" name="Status" value={formData.Status || 'Active'} onChange={handleChange} required>
          <option value="Active">Active</option>
          <option value="Maintenance">Maintenance</option>
          <option value="Deprecated">Deprecated</option>
        </select>
      </div>

      {/* 8. Username & 9. Password */}
      <div className="form-row">
        <div className="form-group">
          <label htmlFor="Username">Username</label>
          <input 
            type="text" 
            id="Username" 
            name="Username" 
            maxLength={100}
            value={formData.Username || ''} 
            onChange={handleChange} 
            placeholder="Demo login user" 
          />
        </div>

        <div className="form-group">
          <label htmlFor="Password">Password</label>
          <div className="password-input-wrapper">
            <input 
              type={showPassword ? 'text' : 'password'} 
              id="Password" 
              name="Password" 
              maxLength={100}
              value={formData.Password || ''} 
              onChange={handleChange} 
              placeholder="Demo login password" 
            />
            <button 
              type="button" 
              className="password-toggle-btn" 
              onClick={togglePasswordVisibility}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              title={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                  <line x1="1" y1="1" x2="23" y2="23"></line>
                </svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                  <circle cx="12" cy="12" r="3"></circle>
                </svg>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* 10. Google APIs */}
      <div className="form-group">
        <div className="label-wrapper">
          <label htmlFor="Google APIs">Google APIs</label>
          <span className="char-count">{(formData['Google APIs'] || '').length}/100</span>
        </div>
        <input 
          type="text" 
          id="Google APIs" 
          name="Google APIs" 
          maxLength={100}
          value={formData['Google APIs'] || ''} 
          onChange={handleChange} 
          placeholder="Maps SDK, Places API, etc." 
        />
      </div>

      {/* 11. Thumbnail */}
      <div className="form-group">
        <label htmlFor="Thumbnail">Thumbnail URL</label>
        <input 
          type="url" 
          id="Thumbnail" 
          name="Thumbnail" 
          value={formData.Thumbnail || ''} 
          onChange={handleChange} 
          placeholder="https://..." 
        />
      </div>

      {/* 12. Remarks */}
      <div className="form-group">
        <div className="label-wrapper">
          <label htmlFor="Remarks">Remarks</label>
          <span className="char-count">{(formData.Remarks || '').length}/300</span>
        </div>
        <textarea 
          id="Remarks" 
          name="Remarks" 
          maxLength={300}
          value={formData.Remarks || ''} 
          onChange={handleChange} 
          rows="2" 
          placeholder="Administrative notes..." 
        />
      </div>

      {/* 13. Github Repo */}
      <div className="form-group">
        <label htmlFor="Github Repo">Github Repo</label>
        <input 
          type="url" 
          id="Github Repo" 
          name="Github Repo" 
          value={formData['Github Repo'] || ''} 
          onChange={handleChange} 
          placeholder="https://github.com/..." 
        />
      </div>

      {/* 14. Maintainer */}
      <div className="form-group">
        <div className="label-wrapper">
          <label htmlFor="Maintainer">Maintainer Contact</label>
          <span className="char-count">{(formData.Maintainer || '').length}/100</span>
        </div>
        <input 
          type="email" 
          id="Maintainer" 
          name="Maintainer" 
          maxLength={100}
          value={formData.Maintainer || ''} 
          onChange={handleChange} 
          placeholder="maintainer@email.com" 
        />
      </div>
    </div>
  );
}