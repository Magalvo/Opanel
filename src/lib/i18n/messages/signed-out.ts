// Sign-in, first-time setup and the invitation page (WI-180). English is the source;
// European Portuguese is beside it.
import { PRODUCT_NAME } from "@/lib/product-name";

export const signedOut = {
  en: {
    "signedOut.language.label": "Language",
    "signedOut.email": "Email",
    "signedOut.password": "Password",
    "signedOut.confirmPassword": "Confirm password",
    "signedOut.mismatch": "The passwords do not match.",
    "signedOut.passwordInvalid": "Use 12 to 128 characters.",
    "signedOut.check": "Please check the details and try again.",
    "signedOut.failed": "Something went wrong. Please try again.",
    "signedOut.waitLater": "Too many attempts. Try again later.",
    "signedOut.waitMinutes": {
      one: "Too many attempts. Try again in {count} minute.",
      other: "Too many attempts. Try again in {count} minutes.",
    },
    "signedOut.signIn.title": "Sign in",
    "signedOut.signIn.heading": `Sign in to ${PRODUCT_NAME}`,
    "signedOut.signIn.passwordSet": "Your password is set. Sign in with it.",
    "signedOut.signIn.adminCreated": "The administrator was created. Sign in with your password.",
    "signedOut.signIn.invalid": "Invalid email or password.",
    "signedOut.signIn.submit": "Sign in",
    "signedOut.signIn.pending": "Signing in…",
    "signedOut.signIn.forgot": "Forgot your password? Ask an administrator for a reset link.",
    "signedOut.setup.title": `Set up ${PRODUCT_NAME}`,
    "signedOut.setup.intro": "Create the administrator account. You will be signed in right away.",
    "signedOut.setup.tokenHint": "Enter the setup token from the server's configuration.",
    "signedOut.setup.locked":
      "This server needs a setup token before anyone can create the first administrator. Set {setting} in its configuration (see {file}), restart it, and reload this page.",
    "signedOut.setup.token": "Setup token",
    "signedOut.setup.name": "Name",
    "signedOut.setup.nameInvalid": "Use 1 to 100 characters.",
    "signedOut.setup.emailInvalid": "Enter a valid email address.",
    "signedOut.setup.tokenWrong": "The setup token is not correct.",
    "signedOut.setup.unconfirmed":
      "We could not confirm the setup. The administrator may already exist: try signing in.",
    "signedOut.setup.alreadyDone":
      "This installation is already set up. If you just created the administrator, sign in.",
    "signedOut.setup.busy": "The server is busy. Try again in a moment.",
    "signedOut.setup.submit": "Create administrator",
    "signedOut.setup.pending": "Creating…",
    "signedOut.accept.title": "Choose a password",
    "signedOut.accept.heading": "Choose your password",
    "signedOut.accept.intro":
      "Choose a password to finish setting up your account. You will be signed in right away.",
    "signedOut.accept.invalidLink": "This link is not valid.",
    "signedOut.accept.unconfirmed":
      "We could not confirm the change. Your password may already be set: try signing in with it. If that does not work, ask an administrator for a new link.",
    "signedOut.accept.noLongerValid":
      "This link is no longer valid. If you just set your password with it, sign in with that password; otherwise ask an administrator for a new one.",
    "signedOut.accept.submit": "Set password",
    "signedOut.accept.pending": "Setting password…",
    "signedOut.accept.signedOutElsewhere": "You will be signed out everywhere else.",
  },
  "pt-PT": {
    "signedOut.language.label": "Idioma",
    "signedOut.email": "Email",
    "signedOut.password": "Palavra-passe",
    "signedOut.confirmPassword": "Confirmar palavra-passe",
    "signedOut.mismatch": "As palavras-passe não coincidem.",
    "signedOut.passwordInvalid": "Use entre 12 e 128 carateres.",
    "signedOut.check": "Verifique os dados e tente novamente.",
    "signedOut.failed": "Ocorreu um erro. Tente novamente.",
    "signedOut.waitLater": "Demasiadas tentativas. Tente novamente mais tarde.",
    "signedOut.waitMinutes": {
      one: "Demasiadas tentativas. Tente novamente dentro de {count} minuto.",
      other: "Demasiadas tentativas. Tente novamente dentro de {count} minutos.",
    },
    "signedOut.signIn.title": "Iniciar sessão",
    "signedOut.signIn.heading": `Iniciar sessão no ${PRODUCT_NAME}`,
    "signedOut.signIn.passwordSet": "A sua palavra-passe está definida. Inicie sessão com ela.",
    "signedOut.signIn.adminCreated":
      "O administrador foi criado. Inicie sessão com a sua palavra-passe.",
    "signedOut.signIn.invalid": "Email ou palavra-passe inválidos.",
    "signedOut.signIn.submit": "Iniciar sessão",
    "signedOut.signIn.pending": "A iniciar sessão…",
    "signedOut.signIn.forgot":
      "Esqueceu-se da palavra-passe? Peça a um administrador uma ligação de reposição.",
    "signedOut.setup.title": `Configurar o ${PRODUCT_NAME}`,
    "signedOut.setup.intro": "Crie a conta de administrador. A sessão será iniciada de imediato.",
    "signedOut.setup.tokenHint": "Introduza o token de configuração definido no servidor.",
    "signedOut.setup.locked":
      "Este servidor precisa de um token de configuração antes de alguém poder criar o primeiro administrador. Defina {setting} na configuração (consulte {file}), reinicie-o e recarregue esta página.",
    "signedOut.setup.token": "Token de configuração",
    "signedOut.setup.name": "Nome",
    "signedOut.setup.nameInvalid": "Use entre 1 e 100 carateres.",
    "signedOut.setup.emailInvalid": "Introduza um endereço de email válido.",
    "signedOut.setup.tokenWrong": "O token de configuração não está correto.",
    "signedOut.setup.unconfirmed":
      "Não foi possível confirmar a configuração. O administrador pode já existir: tente iniciar sessão.",
    "signedOut.setup.alreadyDone":
      "Esta instalação já está configurada. Se acabou de criar o administrador, inicie sessão.",
    "signedOut.setup.busy": "O servidor está ocupado. Tente novamente dentro de momentos.",
    "signedOut.setup.submit": "Criar administrador",
    "signedOut.setup.pending": "A criar…",
    "signedOut.accept.title": "Escolher uma palavra-passe",
    "signedOut.accept.heading": "Escolha a sua palavra-passe",
    "signedOut.accept.intro":
      "Escolha uma palavra-passe para concluir a configuração da sua conta. A sessão será iniciada de imediato.",
    "signedOut.accept.invalidLink": "Esta ligação não é válida.",
    "signedOut.accept.unconfirmed":
      "Não foi possível confirmar a alteração. A sua palavra-passe pode já estar definida: tente iniciar sessão com ela. Se não funcionar, peça a um administrador uma nova ligação.",
    "signedOut.accept.noLongerValid":
      "Esta ligação já não é válida. Se acabou de definir a palavra-passe com ela, inicie sessão com essa palavra-passe; caso contrário, peça a um administrador uma nova ligação.",
    "signedOut.accept.submit": "Definir palavra-passe",
    "signedOut.accept.pending": "A definir palavra-passe…",
    "signedOut.accept.signedOutElsewhere": "A sessão será terminada em todos os outros locais.",
  },
} as const;
