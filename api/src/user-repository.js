const { Op } = require('sequelize');
const { hashPassword, verifyPassword } = require('./utils/password');

const DEMO_ADMIN = {
  id: 'user-demo-admin',
  name: 'Admin',
  prenom: 'Demo',
  login: 'admin',
  email: 'admin@cnam.fr',
  password: 'admin123'
};

function publicUser(user) {
  if (!user) return null;
  const value = typeof user.get === 'function' ? user.get({ plain: true }) : user;
  const createdAt = value.createdAt instanceof Date ? value.createdAt.toISOString() : value.createdAt;
  const name = value.name || value.nom || 'Utilisateur';
  const login = value.login || (value.email ? value.email.split('@')[0] : name.toLowerCase());
  return {
    id: value.id,
    name,
    nom: name,
    prenom: value.prenom ?? null,
    login,
    email: value.email,
    createdAt
  };
}

function conflictError(message = 'Cette adresse e-mail ou cet identifiant est déjà utilisé.') {
  return Object.assign(new Error(message), { status: 409 });
}

function createMemoryUserRepository({ seedDemo = false } = {}) {
  const users = [];

  const repository = {
    async initialize() {
      if (users.length === 0) {
        await repository.create(DEMO_ADMIN);
      }
    },
    async getAll() {
      return users.map(publicUser).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    },
    async getById(id) {
      const found = users.find((candidate) => candidate.id === id);
      return publicUser(found);
    },
    async create(user) {
      const normalizedEmail = user.email.trim().toLowerCase();
      const normalizedLogin = user.login ? user.login.trim().toLowerCase() : null;

      if (users.some((existing) => existing.email.toLowerCase() === normalizedEmail)) {
        throw conflictError('Cette adresse e-mail est déjà utilisée.');
      }
      if (normalizedLogin && users.some((existing) => existing.login && existing.login.toLowerCase() === normalizedLogin)) {
        throw conflictError('Ce login est déjà utilisé.');
      }

      const savedUser = {
        id: user.id,
        name: user.name.trim(),
        prenom: user.prenom ? user.prenom.trim() : null,
        login: user.login ? user.login.trim() : null,
        email: normalizedEmail,
        passwordHash: await hashPassword(user.password),
        createdAt: new Date().toISOString()
      };
      users.push(savedUser);
      return publicUser(savedUser);
    },
    async authenticate(identifier, password) {
      const normalized = identifier.trim().toLowerCase();
      const user = users.find(
        (candidate) =>
          candidate.email.toLowerCase() === normalized ||
          (candidate.login && candidate.login.toLowerCase() === normalized)
      );
      if (!user || !(await verifyPassword(password, user.passwordHash))) return null;
      return publicUser(user);
    },
    async delete(id) {
      const index = users.findIndex((user) => user.id === id);
      if (index === -1) return false;
      users.splice(index, 1);
      return true;
    }
  };

  if (seedDemo) {
    void repository.initialize();
  }

  return repository;
}

function createSequelizeUserRepository(User) {
  return {
    async initialize() {
      const count = await User.count();
      if (count === 0) {
        await User.create({
          id: DEMO_ADMIN.id,
          name: DEMO_ADMIN.name,
          prenom: DEMO_ADMIN.prenom,
          login: DEMO_ADMIN.login,
          email: DEMO_ADMIN.email,
          passwordHash: await hashPassword(DEMO_ADMIN.password),
          createdAt: new Date()
        });
      }
    },
    async getAll() {
      const users = await User.findAll({
        attributes: ['id', 'name', 'prenom', 'login', 'email', 'createdAt'],
        order: [['name', 'ASC']]
      });
      return users.map(publicUser);
    },
    async getById(id) {
      const user = await User.findByPk(id, {
        attributes: ['id', 'name', 'prenom', 'login', 'email', 'createdAt']
      });
      return publicUser(user);
    },
    async create(user) {
      const normalizedEmail = user.email.trim().toLowerCase();
      const trimmedLogin = user.login ? user.login.trim() : null;

      if (trimmedLogin) {
        const existingLogin = await User.findOne({ where: { login: trimmedLogin } });
        if (existingLogin) throw conflictError('Ce login est déjà utilisé.');
      }

      try {
        const savedUser = await User.create({
          id: user.id,
          name: user.name.trim(),
          prenom: user.prenom ? user.prenom.trim() : null,
          login: trimmedLogin,
          email: normalizedEmail,
          passwordHash: await hashPassword(user.password),
          createdAt: new Date()
        });
        return publicUser(savedUser);
      } catch (error) {
        if (error.name === 'SequelizeUniqueConstraintError') {
          throw conflictError('Cette adresse e-mail est déjà utilisée.');
        }
        throw error;
      }
    },
    async authenticate(identifier, password) {
      const trimmed = identifier.trim();
      const lower = trimmed.toLowerCase();
      const user = await User.findOne({
        where: {
          [Op.or]: [{ email: lower }, { login: trimmed }, { login: lower }]
        }
      });
      if (!user || !(await verifyPassword(password, user.passwordHash))) return null;
      return publicUser(user);
    },
    async delete(id) {
      return (await User.destroy({ where: { id } })) > 0;
    }
  };
}

module.exports = {
  DEMO_ADMIN,
  publicUser,
  createMemoryUserRepository,
  createSequelizeUserRepository
};
