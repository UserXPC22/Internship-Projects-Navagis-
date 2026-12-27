import React, { useState } from 'react';
import FormControls from './FormControls';
import { saveDemoRow } from '../../api/appsScriptApi';

const initialFormState = {
  Region: '',
  Category: '',
  Name: '',
  Description: '',
  'How-To': '',
  URL: '',
  Status: 'Active',
  Username: '',
  Password: '',
  'Google APIs': '',
  Thumbnail: '',
  Remarks: '',
  'Github Repo': '',
  Maintainer: ''
};

export default function DemoForm({ initialData, onSaveSuccess, onClose, onSubmittingChange, entries }) {
  const [formData, setFormData] = useState(initialData || initialFormState);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  const setSubmittingState = (isSubmitting) => {
    setSubmitting(isSubmitting);
    if (onSubmittingChange) {
      onSubmittingChange(isSubmitting);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value
    }));

    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const validate = () => {
    const errs = {};

    if (!formData.Name?.trim()) {
      errs.Name = 'Demo Name is required';
    } else if (formData.Name.length > 60) {
      errs.Name = 'Demo Name must be 60 characters or fewer';
    }

    if (!formData.Region?.trim()) {
      errs.Region = 'Region is required';
    } else if (formData.Region.length > 20) {
      errs.Region = 'Region must be 20 characters or fewer';
    }

    if (!formData.Category?.trim()) {
      errs.Category = 'Category is required';
    } else if (formData.Category.length > 60) {
      errs.Category = 'Category must be 60 characters or fewer';
    }

    if (formData.Description && formData.Description.length > 250) {
      errs.Description = 'Description must be 250 characters or fewer';
    }

    if (formData['How-To'] && formData['How-To'].length > 500) {
      errs['How-To'] = 'How-To must be 500 characters or fewer';
    }

    const urlPattern = /^https:\/\/.+/i;
    if (!formData.URL || !urlPattern.test(formData.URL)) {
      errs.URL = 'Demo URL must start with https://';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError(null);

    if (!validate()) return;

    setSubmittingState(true);
    try {
      await saveDemoRow(formData);

      if (onSaveSuccess) {
        await onSaveSuccess();
      }

      if (onClose) {
        onClose();
      }
    } catch (err) {
      console.error('Failed to save demo:', err);
      setSubmitError(err.message || 'Failed to save demo entry.');
    } finally {
      setSubmittingState(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="demo-form">
      {submitError && (
        <div className="form-error-banner" style={{ color: '#d32f2f', marginBottom: '1rem', fontSize: '12px', fontWeight: 600 }}>
          {submitError}
        </div>
      )}

      <FormControls 
        formData={formData} 
        handleChange={handleChange} 
        errors={errors} 
        entries={entries}
      />
      
      <div className="form-actions">
        <button 
          type="button" 
          className="btn-secondary" 
          onClick={onClose} 
          disabled={submitting}
        >
          Cancel
        </button>
        <button 
          type="submit" 
          className="btn-primary" 
          disabled={submitting}
        >
          {submitting ? 'Saving...' : 'Save Demo'}
        </button>
      </div>
    </form>
  );
}