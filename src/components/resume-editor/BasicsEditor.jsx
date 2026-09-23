/**
 * BasicsEditor - Editable contact & personal details
 */

export default function BasicsEditor({ basics = {}, onUpdate }) {
  const handleChange = (field, value) => {
    onUpdate({ [field]: value });
  };

  const handleLocationChange = (locField, value) => {
    const currentLoc = basics.location || {};
    onUpdate({
      location: {
        ...currentLoc,
        [locField]: value,
        raw: locField === 'raw' ? value : `${locField === 'city' ? value : currentLoc.city || ''}, ${locField === 'state' ? value : currentLoc.state || ''}`.replace(/^, |, $/g, '')
      }
    });
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="text-[11px] font-semibold text-[#615d59] dark:text-[#a1a1aa] uppercase tracking-wider block mb-1">
            Full Name *
          </label>
          <input
            type="text"
            value={basics.name || ''}
            onChange={(e) => handleChange('name', e.target.value)}
            placeholder="e.g. Alex Rivera"
            className="w-full bg-[#fcfbf9] dark:bg-[#121214] border border-[#e6e6e6] dark:border-[#27272a] rounded-lg px-3 py-2 text-xs sm:text-sm text-[#000000] dark:text-[#ffffff] focus:outline-none focus:ring-1 focus:ring-[#000000] dark:focus:ring-[#ffffff]"
          />
        </div>

        <div>
          <label className="text-[11px] font-semibold text-[#615d59] dark:text-[#a1a1aa] uppercase tracking-wider block mb-1">
            Email Address *
          </label>
          <input
            type="email"
            value={basics.email || ''}
            onChange={(e) => handleChange('email', e.target.value)}
            placeholder="e.g. alex@example.com"
            className="w-full bg-[#fcfbf9] dark:bg-[#121214] border border-[#e6e6e6] dark:border-[#27272a] rounded-lg px-3 py-2 text-xs sm:text-sm text-[#000000] dark:text-[#ffffff] focus:outline-none focus:ring-1 focus:ring-[#000000] dark:focus:ring-[#ffffff]"
          />
        </div>

        <div>
          <label className="text-[11px] font-semibold text-[#615d59] dark:text-[#a1a1aa] uppercase tracking-wider block mb-1">
            Phone Number
          </label>
          <input
            type="text"
            value={basics.phone || ''}
            onChange={(e) => handleChange('phone', e.target.value)}
            placeholder="e.g. (555) 234-5678"
            className="w-full bg-[#fcfbf9] dark:bg-[#121214] border border-[#e6e6e6] dark:border-[#27272a] rounded-lg px-3 py-2 text-xs sm:text-sm text-[#000000] dark:text-[#ffffff] focus:outline-none focus:ring-1 focus:ring-[#000000] dark:focus:ring-[#ffffff]"
          />
        </div>

        <div>
          <label className="text-[11px] font-semibold text-[#615d59] dark:text-[#a1a1aa] uppercase tracking-wider block mb-1">
            Location
          </label>
          <input
            type="text"
            value={basics.location?.raw || (basics.location?.city ? `${basics.location.city}, ${basics.location.state || ''}` : '')}
            onChange={(e) => handleLocationChange('raw', e.target.value)}
            placeholder="e.g. San Francisco, CA"
            className="w-full bg-[#fcfbf9] dark:bg-[#121214] border border-[#e6e6e6] dark:border-[#27272a] rounded-lg px-3 py-2 text-xs sm:text-sm text-[#000000] dark:text-[#ffffff] focus:outline-none focus:ring-1 focus:ring-[#000000] dark:focus:ring-[#ffffff]"
          />
        </div>

        <div>
          <label className="text-[11px] font-semibold text-[#615d59] dark:text-[#a1a1aa] uppercase tracking-wider block mb-1">
            LinkedIn Profile
          </label>
          <input
            type="text"
            value={basics.linkedin || ''}
            onChange={(e) => handleChange('linkedin', e.target.value)}
            placeholder="e.g. linkedin.com/in/alexrivera"
            className="w-full bg-[#fcfbf9] dark:bg-[#121214] border border-[#e6e6e6] dark:border-[#27272a] rounded-lg px-3 py-2 text-xs sm:text-sm text-[#000000] dark:text-[#ffffff] focus:outline-none focus:ring-1 focus:ring-[#000000] dark:focus:ring-[#ffffff]"
          />
        </div>

        <div>
          <label className="text-[11px] font-semibold text-[#615d59] dark:text-[#a1a1aa] uppercase tracking-wider block mb-1">
            GitHub / Portfolio
          </label>
          <input
            type="text"
            value={basics.github || ''}
            onChange={(e) => handleChange('github', e.target.value)}
            placeholder="e.g. github.com/arivera"
            className="w-full bg-[#fcfbf9] dark:bg-[#121214] border border-[#e6e6e6] dark:border-[#27272a] rounded-lg px-3 py-2 text-xs sm:text-sm text-[#000000] dark:text-[#ffffff] focus:outline-none focus:ring-1 focus:ring-[#000000] dark:focus:ring-[#ffffff]"
          />
        </div>
      </div>
    </div>
  );
}
