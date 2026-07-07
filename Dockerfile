FROM node:22-alpine AS build

WORKDIR /web

ENV PATH=/web/node_modules/.bin:$PATH

COPY package.json yarn.lock ./
RUN yarn install

COPY . /web

ARG NEXT_PUBLIC_DEFAULT_API
ENV NEXT_PUBLIC_DEFAULT_API=$NEXT_PUBLIC_DEFAULT_API
RUN yarn build

FROM node:22-alpine AS run

WORKDIR /web

COPY --from=build /web/.next ./.next
COPY --from=build /web/public ./public
COPY --from=build /web/node_modules ./node_modules
COPY --from=build /web/package.json ./package.json

EXPOSE 3000
COPY entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh
ENTRYPOINT ["/entrypoint.sh"]
CMD ["yarn", "start"]