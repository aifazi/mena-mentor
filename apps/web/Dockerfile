FROM node:20-alpine

WORKDIR /app

# Copy root package files for monorepo
COPY package.json package-lock.json* turbo.json ./
COPY apps/web/package.json apps/web/package.json

# Install dependencies
RUN npm install

# Copy application code
COPY apps/web/ apps/web/

# Expose port
EXPOSE 3000

# Run the application
WORKDIR /app/apps/web
CMD ["npm", "run", "dev"]
