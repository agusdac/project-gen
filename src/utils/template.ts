/**
 * Renders a template string by replacing {{variableName}} placeholders.
 * Unknown variables are left as-is so double-brace syntax in generated
 * template files (e.g. Vue templates) is not accidentally stripped.
 */
export function renderTemplate(content: string, variables: Record<string, string>): string {
  return content.replace(/\{\{(\w+)\}\}/g, (match, key: string) => {
    return Object.prototype.hasOwnProperty.call(variables, key) ? variables[key] : match
  })
}
