FROM maven:3.9.9-eclipse-temurin-21 AS build

WORKDIR /app

COPY pom.xml .
RUN mvn -B dependency:go-offline

COPY src ./src
RUN mvn -B clean package -DskipTests

FROM eclipse-temurin:21-jre

WORKDIR /app

ENV SPRING_PROFILES_ACTIVE=prod
ENV SERVER_PORT=8080

COPY --from=build /app/target/cloud-native-backend-0.0.1-SNAPSHOT.jar app.jar

RUN useradd --system --no-create-home --shell /usr/sbin/nologin app
USER app

EXPOSE 8080

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
