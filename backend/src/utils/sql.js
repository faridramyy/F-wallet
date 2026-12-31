// The SET part of an UPDATE for a set of changes, and its values:
//
//   const { set, values } = setClause({ notes: "x" }, 3);
//   -> set: "notes = $3, updated_at = DEFAULT", values: ["x"]
//
// Column names go into the SQL as they are, so only pass keys that are fixed
// in the code or were checked by a strict schema.
export const setClause = (changes, firstParam) => ({
  set: [
    ...Object.keys(changes).map(
      (column, index) => `${column} = $${index + firstParam}`,
    ),
    "updated_at = DEFAULT",
  ].join(", "),
  values: Object.values(changes),
});
