/**
 * CertificationsEditor - Manage certifications with stable IDs
 */

export default function CertificationsEditor({
  certifications = [],
  onAddCertification,
  onUpdateCertification,
  onRemoveCertification
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-bold text-[#000000] dark:text-[#ffffff] uppercase tracking-wider">
          Certifications ({certifications.length})
        </h4>
        <button
          type="button"
          onClick={() =>
            onAddCertification({
              name: '',
              issuer: '',
              date: '',
              url: ''
            })
          }
          className="px-3 py-1.5 rounded-lg bg-[#000000] dark:bg-[#ffffff] text-[#ffffff] dark:text-[#000000] text-xs font-medium hover:opacity-90 transition-opacity flex items-center gap-1.5 cursor-pointer"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          <span>Add Certification</span>
        </button>
      </div>

      {certifications.length === 0 ? (
        <div className="p-4 text-center border border-dashed border-[#e6e6e6] dark:border-[#27272a] rounded-xl text-xs text-[#615d59] dark:text-[#a1a1aa]">
          No certifications added yet.
        </div>
      ) : (
        <div className="space-y-3">
          {certifications.map((cert) => (
            <div
              key={cert.id}
              className="p-3 rounded-xl border border-[#e6e6e6] dark:border-[#27272a] bg-[#fcfbf9] dark:bg-[#121214] flex flex-col sm:flex-row items-start sm:items-center gap-2"
            >
              <input
                type="text"
                value={cert.name || ''}
                onChange={(e) => onUpdateCertification(cert.id, { name: e.target.value })}
                placeholder="Certification Name"
                className="flex-1 bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] rounded-lg px-2.5 py-1.5 text-xs text-[#000000] dark:text-[#ffffff] focus:outline-none focus:ring-1 focus:ring-[#000000] dark:focus:ring-[#ffffff]"
              />
              <input
                type="text"
                value={cert.issuer || ''}
                onChange={(e) => onUpdateCertification(cert.id, { issuer: e.target.value })}
                placeholder="Issuer (e.g. AWS)"
                className="w-full sm:w-36 bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] rounded-lg px-2.5 py-1.5 text-xs text-[#000000] dark:text-[#ffffff] focus:outline-none focus:ring-1 focus:ring-[#000000] dark:focus:ring-[#ffffff]"
              />
              <input
                type="text"
                value={cert.date || ''}
                onChange={(e) => onUpdateCertification(cert.id, { date: e.target.value })}
                placeholder="Year (e.g. 2024)"
                className="w-full sm:w-24 bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] rounded-lg px-2.5 py-1.5 text-xs text-[#000000] dark:text-[#ffffff] focus:outline-none focus:ring-1 focus:ring-[#000000] dark:focus:ring-[#ffffff]"
              />
              <button
                type="button"
                onClick={() => onRemoveCertification(cert.id)}
                title="Remove Certification"
                className="p-1 text-[#dc2626] hover:text-[#b91c1c] dark:hover:text-[#f87171] cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
