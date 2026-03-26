FROM node:20-alpine

WORKDIR /app

COPY package*.json ./

RUN npm install

COPY . .

RUN npx tsc

# Default command can be overridden in docker-compose
CMD ["npm", "run", "start:worker"]
