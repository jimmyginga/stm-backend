export interface User {
  id: string;
  name: string;
  phone?: string; // Opcional - pode usar email como login principal
  email?: string; // Opcional - pode usar telefone como login principal
  password: string;
  userType: 'passenger' | 'driver';
  isVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export class UserEntity {
  private _id: string;
  private _name: string;
  private _phone?: string;
  private _email?: string;
  private _password: string;
  private _userType: 'passenger' | 'driver';
  private _isVerified: boolean;
  private _createdAt: Date;
  private _updatedAt: Date;

  constructor(data: User) {
    this._id = data.id;
    this._name = data.name;
    this._phone = data.phone;
    this._email = data.email;
    this._password = data.password;
    this._userType = data.userType;
    this._isVerified = data.isVerified;
    this._createdAt = data.createdAt;
    this._updatedAt = data.updatedAt;
  }

  // Getters
  get id(): string {
    return this._id;
  }

  get name(): string {
    return this._name;
  }

  get phone(): string | undefined {
    return this._phone;
  }

  get email(): string | undefined {
    return this._email;
  }

  get password(): string {
    return this._password;
  }

  get userType(): 'passenger' | 'driver' {
    return this._userType;
  }

  get isVerified(): boolean {
    return this._isVerified;
  }

  get createdAt(): Date {
    return this._createdAt;
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }

  // Métodos de negócio
  public validatePhone(): boolean {
    if (!this._phone) return true; // Telefone é opcional
    // Validação básica de telefone Angolano
    const phoneRegex = /^(\+244\s?)?(\(?\d{2}\)?\s?)?\d{4,5}-?\d{4}$/;
    return phoneRegex.test(this._phone);
  }

  public validateEmail(): boolean {
    if (!this._email) return true; // Email é opcional
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(this._email);
  }

  public hasLoginMethod(): boolean {
    return !!(this._phone || this._email);
  }

  public validateName(): boolean {
    return this._name.length >= 2 && this._name.length <= 100;
  }

  public validatePassword(): boolean {
    // Mínimo 6 caracteres
    return this._password.length >= 6;
  }

  public isDriver(): boolean {
    return this._userType === 'driver';
  }

  public isPassenger(): boolean {
    return this._userType === 'passenger';
  }

  public markAsVerified(): void {
    this._isVerified = true;
    this._updatedAt = new Date();
  }

  public updateName(newName: string): void {
    if (newName.length < 2 || newName.length > 100) {
      throw new Error('Nome deve ter entre 2 e 100 caracteres');
    }
    this._name = newName;
    this._updatedAt = new Date();
  }

  public updatePhone(newPhone: string): void {
    if (newPhone) {
      const phoneRegex = /^(\+244\s?)?(\(?\d{2}\)?\s?)?\d{4,5}-?\d{4}$/;
      if (!phoneRegex.test(newPhone)) {
        throw new Error('Formato de telefone inválido');
      }
    }
    this._phone = newPhone;
    this._updatedAt = new Date();
  }

  public updateEmail(newEmail: string): void {
    if (newEmail) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(newEmail)) {
        throw new Error('Formato de email inválido');
      }
    }
    this._email = newEmail;
    this._updatedAt = new Date();
  }

  public updatePassword(newPassword: string): void {
    if (newPassword.length < 6) {
      throw new Error('Senha deve ter pelo menos 6 caracteres');
    }
    this._password = newPassword;
    this._updatedAt = new Date();
  }

  public toJSON(): Omit<User, 'password'> {
    return {
      id: this._id,
      name: this._name,
      phone: this._phone,
      email: this._email,
      userType: this._userType,
      isVerified: this._isVerified,
      createdAt: this._createdAt,
      updatedAt: this._updatedAt
    };
  }

  public toDatabase(): User {
    return {
      id: this._id,
      name: this._name,
      phone: this._phone,
      email: this._email,
      password: this._password,
      userType: this._userType,
      isVerified: this._isVerified,
      createdAt: this._createdAt,
      updatedAt: this._updatedAt
    };
  }

  public static create(data: Omit<User, 'id' | 'createdAt' | 'updatedAt'>): UserEntity {
    const now = new Date();
    const user = new UserEntity({
      ...data,
      id: '', // Será definido pelo banco de dados
      createdAt: now,
      updatedAt: now
    });

    // Validações
    if (!user.validateName()) {
      throw new Error('Nome inválido');
    }

    if (!user.hasLoginMethod()) {
      throw new Error('Deve fornecer pelo menos um telefone ou email');
    }

    if (!user.validatePhone()) {
      throw new Error('Telefone inválido');
    }

    if (!user.validateEmail()) {
      throw new Error('Email inválido');
    }

    if (!user.validatePassword()) {
      throw new Error('Senha inválida');
    }

    return user;
  }
}
