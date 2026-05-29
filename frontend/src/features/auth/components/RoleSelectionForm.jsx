export const AVAILABLE_ROLES = ['reader', 'writer', 'approver', 'admin'];

export function createDefaultRoleSelection() {
  return {
    role: 'reader',
    projectId: '',
    scopeId: '',
  };
}

export function RoleSelectionForm({ value, onChange, errorMessage }) {
  const rows = Array.isArray(value) ? value : [];

  const updateRow = (index, patch) => {
    const nextRows = rows.map((row, rowIndex) => {
      if (rowIndex !== index) {
        return row;
      }

      return {
        ...row,
        ...patch,
      };
    });

    onChange(nextRows);
  };

  const addRow = () => {
    onChange([...rows, createDefaultRoleSelection()]);
  };

  const removeRow = (index) => {
    onChange(rows.filter((_, rowIndex) => rowIndex !== index));
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-700">Role Selections</p>
        <button
          type="button"
          onClick={addRow}
          className="text-xs font-semibold px-2.5 py-1.5 rounded-md border border-slate-300 text-slate-700 hover:bg-slate-100"
        >
          + Add Role
        </button>
      </div>

      <div className="space-y-3">
        {rows.length === 0 ? (
          <p className="text-xs text-slate-500 border border-dashed border-slate-300 rounded-lg px-3 py-2 bg-slate-50">
            No role rows. Registering with no role rows will default to a global `reader` role.
          </p>
        ) : null}
        {rows.map((row, index) => (
          <div key={`${row.role}-${index}`} className="rounded-lg border border-slate-200 p-3 space-y-3 bg-slate-50/70">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label htmlFor={`role-selection-${index}-role`} className="text-xs font-medium text-slate-600">Role</label>
                  <select
                    id={`role-selection-${index}-role`}
                    value={row.role}
                    onChange={(event) => updateRow(index, { role: event.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    {AVAILABLE_ROLES.map((role) => (
                      <option key={role} value={role}>
                        {role}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label htmlFor={`role-selection-${index}-project`} className="text-xs font-medium text-slate-600">Project ID (optional)</label>
                  <input
                    id={`role-selection-${index}-project`}
                    type="text"
                    value={row.projectId}
                    placeholder="Leave blank to apply this role to all projects"
                    onChange={(event) => updateRow(index, { projectId: event.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm bg-white"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor={`role-selection-${index}-scope`} className="text-xs font-medium text-slate-600">Scope ID (optional)</label>
                  <input
                    id={`role-selection-${index}-scope`}
                    type="text"
                    value={row.scopeId}
                    placeholder="Leave blank to apply this role to all scopes"
                    onChange={(event) => updateRow(index, { scopeId: event.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm bg-white"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => removeRow(index)}
                  className="text-xs font-semibold px-2.5 py-1.5 rounded-md border border-slate-300 text-slate-600"
                >
                  Remove
                </button>
              </div>
            </div>
        ))}
      </div>

      {errorMessage ? <p className="text-xs text-red-600">{errorMessage}</p> : null}
    </div>
  );
}
