import React, { useState, useEffect } from 'react';
import DemoForm from './DemoForm';

export default function AddEditModal({ isOpen, onClose, onSaveSuccess, editingDemo, entries }) {
  const [isClosing, setIsClosing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  
  useEffect(() => {
    if (isOpen) {
      setIsClosing(false);
      setIsSubmitting(false);
    }
  }, [isOpen]);

  if (!isOpen && !isClosing) return null;

  const handleAnimatedClose = () => {
    if (isSubmitting) return; 
    setIsClosing(true);
    setTimeout(() => {
      setIsClosing(false);
      onClose();
    }, 200);
  };

  return (
    <div 
      className={`modal-backdrop ${isClosing ? 'closing' : ''}`} 
      onClick={handleAnimatedClose}
    >
      {/* Full-Screen Rotating Loading Overlay */}
      {isSubmitting && (
        <div className="full-screen-loading-overlay">
          <div className="spinner"></div>
          <p className="loading-text">Saving Demo...</p>
        </div>
      )}

      <div 
        className={`modal-content ${isClosing ? 'closing' : ''}`} 
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2>{editingDemo ? 'Edit Demo Entry' : 'Add a New Demo'}</h2>
          <button 
            type="button" 
            className="close-button" 
            onClick={handleAnimatedClose}
            disabled={isSubmitting}
            aria-label="Close"
          >
            &times;
          </button>
        </div>
        <div className="modal-body">
          <DemoForm 
            initialData={editingDemo} 
            onSaveSuccess={onSaveSuccess} 
            onClose={handleAnimatedClose}
            onSubmittingChange={setIsSubmitting}
            entries={entries}
          />
        </div>
      </div>
    </div>
  );
}