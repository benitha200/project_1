export const InfoRow = ({ children }) => (
    <div className="info-grid">{children}</div>
);

export const InfoItem = ({ label, value }) => (
    <div className="info-item">
        <span className="info-label">{label}</span>
        <span className="info-value">{value || '-'}</span>
    </div>
);