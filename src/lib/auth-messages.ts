// Turns sign-in provider errors into plain French for the owner.
export function authErrorMessage(message: string | undefined): string {
  const m = (message ?? "").toLowerCase();
  if (m.includes("invalid login credentials")) return "E-mail ou mot de passe incorrect.";
  if (m.includes("email not confirmed"))
    return "Confirmez d'abord votre adresse e-mail en cliquant sur le lien reçu par e-mail.";
  if (m.includes("inscriptions sont fermées") || m.includes("database error saving new user"))
    return "La création de compte est fermée : un administrateur existe déjà.";
  if (m.includes("rate limit") || m.includes("security purposes"))
    return "Trop de tentatives. Patientez quelques minutes puis réessayez.";
  if (m.includes("password"))
    return "Ce mot de passe n'est pas accepté. Choisissez-en un plus long et moins courant.";
  return "L'opération a échoué. Vérifiez votre connexion internet puis réessayez.";
}

export const PASSWORD_MIN = 8;

export function passwordProblem(password: string, confirm: string): string | null {
  if (password.length < PASSWORD_MIN)
    return `Le mot de passe doit contenir au moins ${PASSWORD_MIN} caractères.`;
  if (password !== confirm) return "Les deux mots de passe ne sont pas identiques.";
  return null;
}