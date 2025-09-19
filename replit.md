# Phantom Social - Privacy-First Community Platform

## Overview

Phantom Social is a privacy-first social media platform that combines the security and ephemeral nature of secure messaging with community-building features. Built as a React-based Progressive Web App with a Node.js/Express backend, it emphasizes zero-knowledge principles, end-to-end encryption, and democratic governance. The platform enables secure community formation while maintaining complete privacy, data sovereignty, and protection from external monitoring through invitation-only access and ephemeral content with auto-expiration.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript using functional components and hooks
- **UI Library**: shadcn/ui components with Radix UI primitives for accessibility
- **Styling**: Tailwind CSS with dark theme and custom security-focused color scheme
- **State Management**: Zustand with persistence for auth, community, and security stores
- **Data Fetching**: TanStack Query for server state management with custom API layer
- **Routing**: Wouter for lightweight client-side routing
- **Build Tool**: Vite with React plugin and development overlay support

### Backend Architecture
- **Runtime**: Node.js with TypeScript and ES modules
- **Framework**: Express.js for REST API endpoints
- **Real-time Communication**: WebSocket implementation for live messaging and community updates
- **Authentication**: JWT-based authentication with bcrypt password hashing
- **Database ORM**: Drizzle ORM with PostgreSQL dialect for type-safe database operations
- **Cryptography**: Built-in Node.js crypto module for encryption and key management

### Data Storage Design
- **Database**: PostgreSQL with Neon serverless hosting
- **Schema Design**: Separate tables for users, communities, memberships, messages, polls, and security events
- **Encryption**: Community-level encryption keys stored in JSON fields with key rotation support
- **Ephemeral Content**: Built-in expiration timestamps for auto-deleting messages and content
- **Zero-Knowledge Server**: Minimal metadata storage with encrypted content fields

### Security Architecture
- **Multi-Layer Authentication**: PIN entry followed by simulated biometric verification
- **End-to-End Encryption**: Signal Protocol-inspired encryption with community extensions
- **Panic Mode**: Emergency data destruction capability with secure wipe functionality
- **Key Management**: Automatic key rotation, contextual identity management per community
- **Privacy Protection**: Metadata scrubbing, screenshot detection, and session-based security

### Community System
- **Membership Model**: Invitation-only access with role-based permissions (observer, contributor, moderator)
- **Democratic Governance**: Community polling system with consensus-based decision making
- **Federation Support**: Decentralized community discovery across federation nodes
- **Contextual Identity**: Different personas and encryption keys per community

## External Dependencies

### Database Services
- **Neon Database**: Serverless PostgreSQL hosting with connection pooling
- **Drizzle Kit**: Database migration and schema management tools

### Frontend Libraries
- **Radix UI**: Headless component primitives for accessibility and behavior
- **TanStack Query**: Server state management and caching
- **Zustand**: Client-side state management with persistence
- **Tailwind CSS**: Utility-first CSS framework with custom theme
- **React Hook Form**: Form validation with Zod schema validation

### Backend Services
- **WebSocket (ws)**: Real-time bidirectional communication
- **bcrypt**: Password hashing and security
- **jsonwebtoken**: JWT token generation and validation
- **connect-pg-simple**: PostgreSQL session store for Express

### Development Tools
- **Vite**: Build tool with HMR and development server
- **TypeScript**: Static type checking across full stack
- **ESBuild**: Fast JavaScript bundling for production builds
- **Replit Plugins**: Development environment integration and error overlays

### Cryptographic Dependencies
- **Node.js Crypto**: Built-in cryptographic functions for encryption and key generation
- **Web Crypto API**: Browser-based cryptographic operations for client-side security