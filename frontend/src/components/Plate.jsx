import React from 'react';

// A vellum plate: the tile of the folio layout. "ledger" gives the recessed look used for forms. Empty plates hide themselves.
const Plate = ({ children, className = '', ledger = false }) => (
  <section className={`plate ${ledger ? 'plate-ledger' : ''} ${className}`}>{children}</section>
);

export default Plate;
